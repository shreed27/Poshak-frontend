// The live booking flow: customer adds services only (no weight, no slot); the delivery partner weighs at pickup.
import { makeDb, seedUsers, asUser, ID, t, finish } from './harness.mjs';
const db = await makeDb({ realCatalog: true }); await seedUsers(db); const as = asUser(db);
await db.exec(`update app_settings set value='false' where key='require_job_accept'`);
await db.exec(`update app_settings set value='false' where key='require_photos'`);
const { cust: A, cap: C, admin: M } = ID;
const ITEMS = JSON.stringify([{ service_id: 'wash-fold', qty: 1, by_weight: true }, { service_id: 'wash-iron', qty: 1, by_weight: true }]);

// ---- placing an order exactly as the app does now
let r = await as(A, 'authenticated', `insert into orders (order_code, customer_id, customer_phone, service_name, items, pickup_slot, pickup_date, pickup_window, payment_mode, pickup_address, pickup_lat, pickup_lng)
  values ('W-1','${A}','9876543210','Wash & Fold + Wash, Fold & Iron',$1,'As soon as possible',null,null,'online','Flat 4, SG Palya',12.9355,77.6052) returning id, estimated_amount, status, items`, [ITEMS]);
t('order with no slot/date and 1 kg placeholders is accepted', r.ok, r.err);
const id = r.rows?.[0]?.id;
t('placeholder estimate is the minimum charge (59 + 89 = 148 ≥ 99)', Number(r.rows?.[0]?.estimated_amount) === 148, r.rows?.[0]?.estimated_amount);
t('by_weight flag is stored on the lines (riders see "weigh on the scale")', (r.rows?.[0]?.items || []).every((it) => it.by_weight === true));

// one service only: placeholder 59 < minimum 99
r = await as(A, 'authenticated', `insert into orders (order_code, customer_id, service_name, items, pickup_slot, pickup_address, pickup_lat, pickup_lng)
  values ('W-2','${A}','Wash & Fold',$1,'As soon as possible','a',12.9355,77.6052) returning estimated_amount`, [JSON.stringify([{ service_id: 'wash-fold', qty: 1, by_weight: true }])]);
t('single-service placeholder is lifted to the ₹99 minimum', r.ok && Number(r.rows[0].estimated_amount) === 99, r.err || r.rows?.[0]);

// ---- assign → weigh at pickup → final bill
r = await as(M, 'authenticated', `select admin_assign_captain('${id}','${C}')`); t('admin assigns a delivery partner', r.ok, r.err);
const otp = (await db.query(`select pickup_otp from order_secrets where order_id='${id}'`)).rows[0].pickup_otp;
const WEIGHED = JSON.stringify([{ service_id: 'wash-fold', qty: 3.4 }, { service_id: 'wash-iron', qty: 1.6 }]);
r = await as(C, 'authenticated', `select confirm_pickup('${id}','${otp}',$1,12)`, [WEIGHED]); t('partner confirms pickup with the scale weights', r.ok, r.err);
r = await as(A, 'authenticated', `select final_amount, status from orders where id='${id}'`);
t('final bill = 3.4×59 + 1.6×89 = ₹343 (rounded)', r.ok && Math.round(Number(r.rows[0].final_amount)) === 343 && r.rows[0].status === 'picked_up', r.rows?.[0]);

// ---- cancel rules still hold without slots
r = await as(A, 'authenticated', `select cancel_my_order(id) from orders where order_code='W-2'`); t('customer can cancel before pickup', r.ok, r.err);
r = await as(A, 'authenticated', `select cancel_my_order('${id}')`); t('customer cannot cancel after pickup', !r.ok);
finish();
