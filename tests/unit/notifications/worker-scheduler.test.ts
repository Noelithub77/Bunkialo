import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
vi.mock("cloudflare:workers", () => ({DurableObject: class { constructor(public ctx: unknown, public env: unknown) {} }}));
const pushes: string[] = [];
vi.mock("../../../worker/push/send-push", () => ({sendReminderPush: async (input: {reminder:{id:string}}) => { pushes.push(input.reminder.id); return new Response(null,{status:201}); }}));
const LOGIN_KEY={get:async()=>Buffer.alloc(32,7).toString("base64")};
const {UserSession} = await import("../../../worker/session-object");
let clock = Date.parse("2026-10-02T10:00:00Z");
let alarmAt: number | null = null;
let database: DatabaseSync;
let ctx: Record<string, unknown>;
let session: InstanceType<typeof UserSession>;
let nowMock: ReturnType<typeof vi.spyOn>;
let fetchMock: ReturnType<typeof vi.spyOn>;
const seed = (key:string,value:unknown) => database.prepare("INSERT OR REPLACE INTO session_values VALUES (?, ?, ?)").run(key,JSON.stringify(value),clock);
const rowCount = (table:string) => (database.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {n:number}).n;
beforeEach(async () => {
 clock=Date.parse("2026-10-02T10:00:00Z"); alarmAt=null;pushes.length=0;database=new DatabaseSync(":memory:");
 nowMock=vi.spyOn(Date,"now").mockImplementation(()=>clock);
 fetchMock=vi.spyOn(globalThis,"fetch").mockImplementation(async ()=>Response.json({}));
 const storage = {sql: {exec: (query:string,...bindings:(string|number|null)[]) => {
   if(query.includes("CREATE TABLE")) {database.exec(query);return {};}
   const rows=database.prepare(query).all(...bindings);
   return {toArray:()=>rows,one:()=>rows[0]};
 }},getAlarm:async()=>alarmAt,setAlarm:async(t:number)=>{alarmAt=t;},deleteAlarm:async()=>{alarmAt=null;}};
 let ready=Promise.resolve();
 ctx={id:"00000000",storage,blockConcurrencyWhile:(fn:()=>Promise<void>)=>(ready=fn())};
 session=new UserSession(ctx as never,{LOGIN_KEY,ATTENDANCE_PORTAL_URL:"https://attendance.example",VAPID_PRIVATE_KEY:"fake",VAPID_ADMIN_CONTACT:"mailto:test@example.com"} as never);
 await ready;
 seed("attendance",{accessToken:"fixture",refreshToken:"fixture"});
 await session.savePushSubscription({endpoint:"https://push.example/test",keys:{auth:"fixture",p256dh:"fixture"}});
});
afterEach(()=>{nowMock.mockRestore();fetchMock.mockRestore();database.close();});
describe("web reminder alarms",()=>{
 test("no notice checks run by themselves; the object sleeps until a reminder is due",async()=>{
   await session.changeReminders({add:[{id:"deadline",title:"Assignment",body:"",date:clock+3*3600000}],remove:[]});
   expect(alarmAt).toBe(clock+3*3600000);
   clock=alarmAt??0;await session.alarm();
   expect(fetchMock).not.toHaveBeenCalled();expect(pushes).toEqual(["deadline"]);expect(alarmAt).toBeGreaterThan(clock+300*86400000);
 });
 test("an empty early alarm preserves login and future calendar reminders",async()=>{
   await session.changeReminders({add:[{id:"calendar-fixture",title:"Club event",body:"Starts in 30 min",date:clock+3600000,url:"/acad-cal"}],remove:[]});
   clock+=1000;await session.alarm();expect(rowCount("reminders")).toBe(1);expect(session.listScheduledReminderIds()).toEqual(["calendar-fixture"]);
 });
 test("logout removes subscriptions and credentials, then stops all alarms",async()=>{await session.logout();expect(await session.hasPushSubscription()).toBe(false);expect(rowCount("session_values")).toBe(0);expect(alarmAt).toBeNull();});
 test("stable reminder IDs retain delivered receipts across retries",async()=>{await session.changeReminders({add:[{id:"stable",title:"Event",body:"",date:clock}],remove:[]});await session.alarm();expect(pushes).toEqual(["stable"]);await session.changeReminders({add:[{id:"stable",title:"Event",body:"",date:clock}],remove:[]});await session.alarm();expect(pushes).toEqual(["stable"]);});
 test("a sync's batch drops and adds reminders at once and wakes for the earliest one left",async()=>{
   await session.changeReminders({add:[{id:"old",title:"Moved",body:"",date:clock+3600000}],remove:[]});
   await session.changeReminders({add:[{id:"late",title:"B",body:"",date:clock+9*3600000},{id:"soon",title:"A",body:"",date:clock+5*3600000}],remove:["old"]});
   expect([...session.listScheduledReminderIds()].sort()).toEqual(["late","soon"]);expect(alarmAt).toBe(clock+5*3600000);
 });
 test("logins saved in plain text before are locked when the object wakes, and still work",async()=>{
   seed("attendance-credentials",{email:"a@b.c",password:"plain-secret"});
   let ready=Promise.resolve();
   const woken=new UserSession({...ctx,blockConcurrencyWhile:(fn:()=>Promise<void>)=>(ready=fn())} as never,{LOGIN_KEY} as never);
   await ready;
   expect(JSON.stringify(database.prepare("SELECT value FROM session_values").all())).not.toContain("plain-secret");
   expect(woken.getAttendanceCredentials()).toEqual({email:"a@b.c",password:"plain-secret"});
 });
});
