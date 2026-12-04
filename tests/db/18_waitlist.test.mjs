// Pre-launch: people sign in and join a waitlist; orders are refused until admins open ordering.
import { makeDb, seedUsers, asUser, ID, ITEMS, t, finish } from './harness.mjs';
const db = await makeDb(); await seedUsers(db); const as = asUser(db);
const { cust: A, cust2: B, admin: M } = ID;
const V = '00000000-0000-0000-0000-0000000000f1';
await db.exec(`update app_settings set value='false' where key='ordering_open'`);   // production default
const order = (uid) => as(uid, 'authenticated', `insert into orders (order_code, customer_id, service_name, items, pickup_address, pickup_lat, pickup_lng) values (null,'${uid}','x',$1,'a',12.9355,77.6052)`, [ITEMS(1)]);

let r = await order(A); t('orders are refused while ordering is closed', !r.ok && /not taking orders yet/i.test(r.err), r.err);
r = await as(null, 'anon', `select join_waitlist('9876543210','Koramangala')`); t('signed-out visitors cannot join', !r.ok);
r = await as(A, 'authenticated', `select join_waitlist('12345','Koramangala')`); t('bad phone rejected', !r.ok, r.err);
r = await as(A, 'authenticated', `select join_waitlist('9876543210','  ')`); t('area required', !r.ok, r.err);
r = await as(A, 'authenticated', `select join_waitlist('+91 98765 43210','Koramangala 5th Block','560095','2 people, weekly') j`);
t('customer joins: position 1 of 1', r.ok && r.rows[0].j.position === 1 && r.rows[0].j.total === 1 && r.rows[0].j.new === true, r.err || JSON.stringify(r.rows?.[0]?.j));
r = await as(B, 'authenticated', `select join_waitlist('9123456780','SG Palya') j`); t('second person is #2 of 2', r.ok && r.rows[0].j.position === 2 && r.rows[0].j.total === 2, r.err);
r = await as(A, 'authenticated', `select join_waitlist('9876543210','HSR Layout') j`); t('joining again updates, keeps place #1', r.ok && r.rows[0].j.position === 1 && r.rows[0].j.new === false, r.err);
r = await as(A, 'authenticated', `select my_waitlist() w`); t('customer sees their own place and details', r.rows[0].w.position === 1 && r.rows[0].w.area === 'HSR Layout' && r.rows[0].w.phone === '9876543210', JSON.stringify(r.rows[0]?.w));
r = await as(A, 'authenticated', `select count(*)::int n from waitlist`); t('customers see only their own row', r.rows[0].n === 1);
r = await as(M, 'authenticated', `select count(*)::int n from waitlist`); t('admin sees everyone', r.rows[0].n === 2);
r = await as(M, 'authenticated', `select title from notifications where kind='waitlist'`); t('admins are notified of each new signup (not of updates)', r.rows.length === 2, r.rows.length);

// view-only admins can see the list but cannot open ordering
r = await as(M, 'authenticated', `select admin_add_staff('kj@x.in','admin','kj')`);
await db.exec(`insert into auth.users(id,email) values ('${V}','kj@x.in')`); await as(V, 'authenticated', `select claim_staff_role()`);
r = await as(V, 'authenticated', `select count(*)::int n from waitlist`); t('view-only admin sees the waitlist', r.rows[0].n === 2);
r = await as(V, 'authenticated', `select admin_set_setting('ordering_open','true')`); t('view-only admin cannot open ordering', !r.ok);

// launch day
r = await as(M, 'authenticated', `select admin_set_setting('ordering_open','true')`); t('owner opens ordering', r.ok, r.err);
r = await order(A); t('orders work once open', r.ok, r.err);
r = await as(M, 'authenticated', `select admin_set_setting('ordering_open','false')`); t('owner can pause again', r.ok, r.err);
r = await order(B); t('…and orders stop again', !r.ok);
finish();
