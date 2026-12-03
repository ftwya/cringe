import { pbkdf2, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(pbkdf2);
const iterations = 600_000;
export const token = () => randomBytes(32).toString('base64url');
export const digest = value => createHash('sha256').update(value).digest('hex');
export function equal(a,b) {
  const left=Buffer.from(String(a)), right=Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left,right);
}
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status=status; }
}
export function passwordPolicy(password) {
  if(typeof password !== 'string' || [...password].length<10 || [...password].length>128 || Buffer.byteLength(password)>1024)
    throw new HttpError(400,'Пароль должен содержать от 10 до 128 символов.');
}
export async function hashPassword(password) {
  passwordPolicy(password);
  const salt=randomBytes(16).toString('hex');
  const key=await derive(password,salt,iterations,32,'sha256');
  return `pbkdf2-sha256$${iterations}$${salt}$${key.toString('hex')}`;
}
export async function verifyPassword(password,encoded) {
  const [,cost,salt,expected]=encoded.split('$');
  // Use the same expensive operation for unknown accounts.
  const key=await derive(typeof password==='string'?password:'',salt,Number(cost),32,'sha256');
  return equal(key.toString('hex'),expected);
}
export const dummyHash=`pbkdf2-sha256$${iterations}$00000000000000000000000000000000$${'0'.repeat(64)}`;
export function identifier(value) {
  if(typeof value!=='string')throw new HttpError(400,'Укажите телефон или email.');
  const text=value.trim();
  if(text.includes('@')) {
    if(text.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))throw new HttpError(400,'Проверьте email.');
    return {field:'email',value:text.toLowerCase()};
  }
  let number=text.replace(/[\s()+-]/g,'');
  if(number.length===11&&number[0]==='8')number='7'+number.slice(1);
  if(!/^7\d{10}$/.test(number))throw new HttpError(400,'Укажите номер в формате +7 и 10 цифр.');
  return {field:'phone',value:'+'+number};
}
export function fields(body,allowed) {
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!allowed.includes(key)))
    throw new HttpError(400,'Недопустимые поля запроса.');
}
export function name(value) {
  if(typeof value!=='string'||value.trim().length<2||value.trim().length>100)
    throw new HttpError(400,'Имя должно содержать от 2 до 100 символов.');
  return value.trim();
}
