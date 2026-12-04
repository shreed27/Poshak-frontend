// Sequential order numbers (PSK-0001 …): existing orders are renumbered oldest-first, new ones continue the sequence.
import fs from 'node:fs';
import { makeDb, seedUsers, asUser, ID, t, finish } from './harness.mjs';
const db = await makeDb({ upTo: '0015_contact_identity.sql', realCatalog: true }); await seedUsers(db); const as = asUser(db);
const { cust: A, admin: M } = ID;
const ITEMS = JSON.stringify([{ service_id: 'wash-fold', qty: 1, by_weight: true }]);
const place = (code) => as(A, 'authenticated', `insert into orders (order_code, customer_id, service_name, items, pickup_slot, pickup_address, pickup_lat, pickup_lng)
  values (${code === null ? 'null' : `'${code}'`},'${A}','Wash & Fold',$1,'As soon as possible','a',12.9355,77.6052) returning id, order_code`, [ITEMS]);

// ---- three "live" orders with random app codes, created at different times
for (const [code, ago] of [['PSK-48213', '3 days'], ['PSK-19460', '1 day'], ['PSK-77001', '2 days']]) {
  const r = await place(code);
  await db.exec(`update orders set created_at = now() - interval '${ago}' where id='${r.rows[0].id}'`);
}
const before = (await db.query(`select id, order_code from orders order by created_at`)).rows;

// ---- apply the migration
let err = null;
try { await db.exec(fs.readFileSync(new URL('../../supabase/migrations/0016_sequential_order_numbers.sql', import.meta.url), 'utf8')); } catch (e) { err = e.message; }
t('migration applies on a database with orders', !err, err);
const after = (await db.query(`select id, order_code from orders order by created_at`)).rows;
t('past orders renumbered oldest first: PSK-0001, 0002, 0003', after.map((o) => o.order_code).join(',') === 'PSK-0001,PSK-0002,PSK-0003', after.map((o) => o.order_code).join(','));
t('same orders, only the number changed', after.map((o) => o.id).join() === before.map((o) => o.id).join());
const notes = (await db.query(`select count(*)::int n from notifications where body like '%PSK-000%'`)).rows[0].n;
t('renumbering sends no customer notifications', notes === 0, notes);

// ---- new orders continue the sequence, whatever the app sends
let r = await place('PSK-55555'); t('next app order becomes PSK-0004', r.ok && r.rows[0].order_code === 'PSK-0004', r.err || r.rows?.[0]?.order_code);
r = await place(null); t('an order with no code becomes PSK-0005', r.ok && r.rows[0].order_code === 'PSK-0005', r.err || r.rows?.[0]?.order_code);
r = await place('IMPORT-1'); t('a non-PSK code (imports/tests) is kept', r.ok && r.rows[0].order_code === 'IMPORT-1', r.err);
r = await place('PSK-55555'); t('then numbering continues: PSK-0006', r.ok && r.rows[0].order_code === 'PSK-0006', r.rows?.[0]?.order_code);
r = await as(A, 'authenticated', `select order_code from orders where order_code like 'PSK-%' group by order_code having count(*) > 1`);
t('no duplicate numbers', r.rows.length === 0);

// ---- accepted quotes get the next number too, and the admin message names it
r = await as(A, 'authenticated', `select request_quote('Shorten two trousers please','9876543210','12 MG Road, SG Palya',12.9346,77.606,'near the temple','[]'::jsonb) id`);
const q = r.rows?.[0]?.id; t('customer requests a quote', r.ok && q, r.err);
r = await as(M, 'authenticated', `select admin_send_quote('${q}', 450)`); t('admin sends ₹450', r.ok, r.err);
r = await as(A, 'authenticated', `select respond_quote('${q}', true) res`);
t('accepted quote order is PSK-0007', r.ok && r.rows[0].res.order_code === 'PSK-0007', r.err || JSON.stringify(r.rows?.[0]?.res));
r = await as(M, 'authenticated', `select title from notifications where kind='quote' and title like '%accepted%'`);
t('admin notification mentions PSK-0007', r.rows.some((n) => n.title.includes('PSK-0007')), r.rows.map((n) => n.title).join(' | '));
finish();
