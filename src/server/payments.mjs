import {randomUUID,createHmac} from 'node:crypto';
import {HttpError,fields,token,digest,equal} from './security.mjs';

// The demo provider is entirely server-side. No card fields or public callback exist.
export function createPaymentApi({db,now,demoMode,access,dto,history,tx,programs,inventory}){
 const providerSecret=token();
 const sign=receipt=>createHmac('sha256',providerSecret).update(JSON.stringify(receipt)).digest('hex');
 const owns=(user,o)=>db.prepare('SELECT user_id FROM clients WHERE id=?').get(o.client_id)?.user_id===user.id;
 const find=(user,id,own=false)=>{const o=db.prepare('SELECT * FROM orders WHERE id=?').get(id);if(!o||!(own?owns(user,o):access(user,o)))throw new HttpError(404,'Заказ не найден.');return o;};
 const paymentDto=p=>({id:p.id,order_id:p.order_id,method:p.method,status:p.status,mode:p.mode,amount_kopecks:p.amount_kopecks,created_at:p.created_at,refund:db.prepare('SELECT id,amount_kopecks,created_at FROM refunds WHERE payment_id=?').get(p.id)||null});
 function notice(o,kind,message){const c=db.prepare('SELECT user_id FROM clients WHERE id=?').get(o.client_id);if(c.user_id)db.prepare('INSERT OR IGNORE INTO notifications(id,user_id,order_id,kind,message,created_at) VALUES(?,?,?,?,?,?)').run(randomUUID(),c.user_id,o.id,kind,message,now());}
 function confirm(receipt,signature,user){
  if(!equal(sign(receipt),signature))throw new HttpError(403,'Подтверждение провайдера не прошло проверку.');
  const p=db.prepare('SELECT * FROM payments WHERE id=?').get(receipt.paymentId),o=find(user,p.order_id,true);
  if(p.mode!=='demo'||p.status!=='pending'||o.fulfillment_status!=='awaiting_payment'||['succeeded','refunded'].includes(o.payment_status)||p.amount_kopecks!==o.total_kopecks||receipt.amount!==p.amount_kopecks)throw new HttpError(409,'Заказ уже оплачен, отменён или сумма изменилась.');
  if(receipt.outcome==='succeeded'){programs?.beforePaid(o);inventory?.beforePaid(o);}
  const at=now();db.prepare("UPDATE payments SET status=?,provider_event_id=?,resolved_at=? WHERE id=? AND status='pending'").run(receipt.outcome,receipt.eventId,now(),p.id);
  if(receipt.outcome!=='succeeded'){db.prepare('UPDATE orders SET payment_status=? WHERE id=?').run(receipt.outcome,o.id);history(user,o.id,'payment_'+receipt.outcome);return;}
  const items=db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id),physical=items.some(i=>['physical','supplement'].includes(i.kind_snapshot));
  db.prepare("UPDATE orders SET status=?,payment_status='succeeded',fulfillment_status=? WHERE id=?").run(physical?'processing':'fulfilled',physical?'packing':'completed',o.id);
  for(const item of items.filter(i=>['audio','course'].includes(i.kind_snapshot)))db.prepare('INSERT INTO entitlements(id,client_id,order_id,order_item_id,payment_id,granted_at,expires_at) VALUES(?,?,?,?,?,?,?)').run(randomUUID(),o.client_id,o.id,item.id,p.id,at,item.access_days_snapshot?at+item.access_days_snapshot*86400000:null);
  programs?.afterPaid(o);inventory?.afterPaid(o);
  history(user,o.id,'payment_succeeded');history(user,o.id,physical?'packing':'completed');notice(o,'payment_succeeded','Демонстрационная оплата подтверждена. '+(physical?'Физические товары переданы на комплектацию. ':'')+'Приобретённые цифровые материалы доступны в кабинете. Реальные деньги не списывались.');
 }
 return function handle({req,url,data,current}){
  const path=url.pathname,method=req.method,user=current.user;
  if(!path.startsWith('/api/payments')&&!['/api/digital-access','/api/payment-notices','/api/refunds'].includes(path))return null;
  if(!user)throw new HttpError(401,'Войдите.');
  if(path==='/api/digital-access'&&method==='GET')return {status:200,body:{items:db.prepare(`SELECT e.id,e.order_id,e.granted_at,i.title_snapshot,i.kind_snapshot,v.product_id,p.details_json FROM entitlements e JOIN clients c ON c.id=e.client_id JOIN order_items i ON i.id=e.order_item_id JOIN product_variants v ON v.id=i.variant_id JOIN products p ON p.id=v.product_id JOIN orders o ON o.id=e.order_id WHERE c.user_id=? AND e.revoked_at IS NULL AND (e.expires_at IS NULL OR e.expires_at>?) AND o.payment_status IN ('succeeded','partially_refunded')`).all(user.id,now()).map(i=>({...i,details_json:undefined,audioFile:JSON.parse(i.details_json).audioFile||null}))}};
  if(path==='/api/payment-notices'&&method==='GET')return {status:200,body:{notices:db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC,id').all(user.id)}};
  if(path==='/api/payments'&&method==='GET')return {status:200,body:{payments:db.prepare('SELECT * FROM payments ORDER BY created_at DESC,id').all().filter(p=>{const o=db.prepare('SELECT * FROM orders WHERE id=?').get(p.order_id);return access(user,o);}).map(paymentDto),canRefund:user.permissions.includes('refund.manage')}};
  if(method!=='POST')throw new HttpError(405,'Метод не поддерживается.');
  if(!demoMode)throw new HttpError(403,'Демонстрационный эквайринг отключён.');
  if(path==='/api/payments/start'){
   fields(data,['orderId','method']);if(!['card','sbp'].includes(data.method))throw new HttpError(400,'Выберите карту или СБП.');
   return tx(()=>{const o=find(user,data.orderId,true);if(o.fulfillment_status!=='awaiting_payment'||['succeeded','refunded'].includes(o.payment_status))throw new HttpError(409,'Этот заказ нельзя оплатить повторно.');
    let p=db.prepare("SELECT * FROM payments WHERE order_id=? AND status='pending'").get(o.id);if(!p){const id=randomUUID();db.prepare('INSERT INTO payments(id,order_id,method,amount_kopecks,created_at) VALUES(?,?,?,?,?)').run(id,o.id,data.method,o.total_kopecks,now());p=db.prepare('SELECT * FROM payments WHERE id=?').get(id);}
    const confirmationToken=token(),expiresAt=now()+10*60_000;db.prepare('UPDATE payments SET method=?,confirmation_hash=?,confirmation_expires_at=? WHERE id=?').run(data.method,digest(confirmationToken),expiresAt,p.id);db.prepare("UPDATE orders SET payment_status='pending' WHERE id=?").run(o.id);
    return {status:200,body:{payment:paymentDto({...p,method:data.method}),confirmationToken,expiresAt}};
   });
  }
  const match=path.match(/^\/api\/payments\/([^/]+)\/demo$/);
  if(match){fields(data,['outcome','confirmationToken']);if(!['succeeded','failed','cancelled'].includes(data.outcome)||typeof data.confirmationToken!=='string')throw new HttpError(400,'Выберите исход демооплаты.');
   return tx(()=>{const p=db.prepare('SELECT * FROM payments WHERE id=?').get(match[1]);if(!p)throw new HttpError(404,'Платёж не найден.');const o=find(user,p.order_id,true);
    if(p.mode!=='demo'||!p.confirmation_hash||!equal(digest(data.confirmationToken),p.confirmation_hash))throw new HttpError(403,'Неверное подтверждение платежа.');
    if(p.status!=='pending'){if(p.status!==data.outcome)throw new HttpError(409,'Платёж уже завершён с другим результатом.');return {status:200,body:{payment:paymentDto(p),order:dto(o)}};}
    if(p.confirmation_expires_at<=now())throw new HttpError(409,'Демосессия оплаты истекла. Начните оплату заново.');
    const receipt={paymentId:p.id,eventId:randomUUID(),amount:p.amount_kopecks,outcome:data.outcome};confirm(receipt,sign(receipt),user);
    return {status:200,body:{payment:paymentDto(db.prepare('SELECT * FROM payments WHERE id=?').get(p.id)),order:dto(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))}};
   });
  }
  if(path==='/api/refunds'){
   fields(data,['paymentId']);if(!user.permissions.includes('refund.manage'))throw new HttpError(403,'Возврат доступен главному администратору.');
   return tx(()=>{const p=db.prepare('SELECT * FROM payments WHERE id=?').get(data.paymentId);if(!p)throw new HttpError(404,'Платёж не найден.');const o=find(user,p.order_id),existing=db.prepare('SELECT * FROM refunds WHERE payment_id=?').get(p.id);if(existing)return {status:200,body:{refund:existing}};
    if(p.mode!=='demo'||p.status!=='succeeded'||o.payment_status!=='succeeded')throw new HttpError(409,'Возврат доступен только для подтверждённой демооплаты.');
    const id=randomUUID(),at=now();db.prepare('INSERT INTO refunds(id,payment_id,amount_kopecks,created_at,actor_id) VALUES(?,?,?,?,?)').run(id,p.id,p.amount_kopecks,at,user.id);db.prepare("UPDATE orders SET payment_status='refunded',status='cancelled',fulfillment_status='cancelled' WHERE id=?").run(o.id);db.prepare('UPDATE entitlements SET revoked_at=? WHERE order_id=? AND revoked_at IS NULL').run(at,o.id);programs?.afterRefund(o);history(user,o.id,'payment_refunded');notice(o,'payment_refunded','Выполнен демонстрационный полный возврат. Доступ к цифровым позициям этого заказа отозван. Реальные деньги не перемещались.');return {status:201,body:{refund:db.prepare('SELECT * FROM refunds WHERE id=?').get(id)}};
   });
  }
  throw new HttpError(404,'Маршрут оплаты не найден.');
 };
}
