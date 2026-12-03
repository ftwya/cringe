export const roleDefinitions={
  client:{name:'Клиент',interface:'client',permissions:['profile.own','orders.own','sleep.own'],pages:['home','shop','sleep','learning','audio','appointments','programs','library','broadcasts','locations','orders','cart','favorites','messages','returns','loyalty','reviews']},
  specialist:{name:'Специалист',interface:'specialist',permissions:['clients.assigned','calendar.own','notes.own','sleep.consented'],pages:['home','calendar','clients','sleep-shared','notes','reviews','stats']},
  admin:{name:'Главный администратор',interface:'admin',permissions:['staff.read','staff.manage','crm.all','orders.all','catalog.manage','inventory.manage','content.manage','calendar.all','reports.all','refund.manage','support.all','audit.all'],pages:['*']},
  director:{name:'Руководитель компании',interface:'admin',permissions:['staff.read','crm.read.all','orders.read.all','catalog.read','inventory.read','content.read','calendar.read.all','reports.all','support.aggregate','audit.all'],pages:['site','home','crm','clients','tasks','orders','inventory','catalog','courses','audio','calendar','programs','library','locations','reviews','broadcasts','campaigns','returns','support','reports','staff','journal']},
  department_head:{name:'Руководитель подразделения',interface:'admin',permissions:['staff.read.department','crm.department','orders.read.department','inventory.read.department','calendar.department','reports.department','refund.department','support.department','audit.department'],pages:['home','crm','clients','tasks','orders','inventory','catalog','courses','audio','calendar','programs','library','locations','reviews','broadcasts','campaigns','returns','support','reports','staff','journal']},
  sales:{name:'Менеджер по продажам',interface:'admin',permissions:['crm.assigned','orders.read.assigned','catalog.read','inventory.availability','calendar.assigned','reports.own'],pages:['home','crm','clients','tasks','orders','catalog','calendar','programs','library','locations','broadcasts','reports']},
  content:{name:'Контент-менеджер',interface:'admin',permissions:['catalog.manage','content.manage','reviews.moderate','campaigns.manage'],pages:['site','home','tasks','catalog','courses','audio','programs','library','locations','reviews','broadcasts','campaigns']},
  support:{name:'Техническая поддержка',interface:'admin',permissions:['support.assigned','clients.read.assigned','orders.read.assigned','catalog.read','calendar.read.assigned'],pages:['home','clients','tasks','orders','catalog','calendar','library','locations','broadcasts','support']},
  warehouse:{name:'Складской сотрудник',interface:'admin',permissions:['inventory.manage','orders.fulfillment','reports.inventory'],pages:['home','tasks','orders','inventory','catalog','locations','reports']},
};
export const employeeRoles=Object.keys(roleDefinitions).filter(r=>r!=='client');
const priority=['admin','director','department_head','sales','content','support','warehouse','specialist','client'];
export function describeUser(db,id){
  const row=db.prepare('SELECT id,display_name,phone,email,status,department_id,is_demo FROM users WHERE id=?').get(id);
  if(!row)return null;
  const roles=db.prepare('SELECT role_id FROM user_roles WHERE user_id=?').all(id).map(r=>r.role_id);
  const primary=priority.find(r=>roles.includes(r))||'client';
  const definitions=roles.map(r=>roleDefinitions[r]).filter(Boolean);
  return {...row,is_demo:!!row.is_demo,roles,roleLabel:roleDefinitions[primary].name,interface:roleDefinitions[primary].interface,
    permissions:[...new Set(definitions.flatMap(r=>r.permissions))],pages:[...new Set(definitions.flatMap(r=>r.pages))]};
}
export function requirePermission(user,permission){
  if(!user?.permissions.includes(permission))return false;
  return true;
}
