#!/usr/bin/env bash
# Database tests: applies the Supabase shim + all migrations to a scratch Postgres DB, then checks security,
# state machine and concurrency with REAL parallel connections.
# Usage: PGHOST=/tmp PGPORT=5544 PGUSER=pgtest ./supabase/tests/run.sh   (any Postgres 15+ you can create a DB in)
set -u
cd "$(dirname "$0")/../.."
DB=${DB:-cb_test}; PASS=0; FAIL=0; export PGOPTIONS="-c statement_timeout=20000"
dropdb --if-exists $DB >/dev/null 2>&1; createdb $DB
psql -q -d $DB -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_shim.sql >/dev/null 2>&1 || { echo "shim failed"; exit 2; }
for f in supabase/migrations/*.sql; do psql -q -d $DB -v ON_ERROR_STOP=1 -f $f >/dev/null 2>/tmp/mig.err || { echo "MIGRATION FAILED: $f"; cat /tmp/mig.err; exit 2; }; done

sq()  { psql -q -At -d $DB -v ON_ERROR_STOP=1 2>&1 <<<"$1"; }                       # superuser
as()  { local u=$1; shift; psql -q -At -d $DB -v ON_ERROR_STOP=1 2>&1 <<<"begin; set local role authenticated; select set_config('request.jwt.claim.sub','$u',true) \\g /dev/null
$*;
rollback;"; }                                                                          # as an authenticated user (rolled back)
asc() { local u=$1; shift; psql -q -At -d $DB -v ON_ERROR_STOP=1 2>&1 <<<"set role authenticated; select set_config('request.jwt.claim.sub','$u',false) \\g /dev/null
$*"; }                                                                                 # as a user, committed
ok()   { if [[ "$3" == *"$2"* ]]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1"; echo "       expected to contain: $2"; echo "       got: $(echo "$3" | head -3)"; fi; }
nok()  { if [[ "$3" != *"$2"* ]]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1 (should NOT contain '$2')"; fi; }
id() { printf '00000000-0000-0000-0000-%012d' $1; }
S1=$(id 1); S2=$(id 2); VA=$(id 101); VB=$(id 102); ADM=$(id 103)

echo "== seed"
for i in 1 2 3 4 5 6 7 8 101 102 103; do sq "insert into auth.users(id,email) values ('$(id $i)','u$i@college.edu')" >/dev/null; done
OA=$(sq "select id from outlets where name='Night Canteen'"); OB=$(sq "select id from outlets where name='T Cafe'")
out=$(sq "update profiles set role='admin' where id='$ADM'")
ok "first admin can be created from the SQL editor (no logged-in user)" "admin" "$(sq "select role from profiles where id='$ADM'")"
sq "update profiles set role='vendor' where id in ('$VA','$VB')" >/dev/null
sq "insert into outlet_vendors(outlet_id,user_id) values ('$OA','$VA'),('$OB','$VB')" >/dev/null
sq "delete from menu_items; delete from menu_categories" >/dev/null
sq "insert into menu_categories(outlet_id,name) values ('$OA','Mains'),('$OB','Chai')" >/dev/null
sq "insert into menu_items(outlet_id,category_id,name,price,preparation_minutes) select '$OA',id,'Burger',90.50,15 from menu_categories where outlet_id='$OA'" >/dev/null
sq "insert into menu_items(outlet_id,category_id,name,price,preparation_minutes,is_available) select '$OA',id,'Sold Out',50,5,false from menu_categories where outlet_id='$OA'" >/dev/null
sq "insert into menu_items(outlet_id,category_id,name,price,preparation_minutes) select '$OB',id,'Chai',20,3 from menu_categories where outlet_id='$OB'" >/dev/null
TOM=$(sq "select (now() at time zone 'Asia/Kolkata')::date + 2")
sq "select ensure_slots('$OA','$TOM'); select ensure_slots('$OB','$TOM')" >/dev/null
BURGER=$(sq "select id from menu_items where name='Burger'"); SOLD=$(sq "select id from menu_items where name='Sold Out'"); CHAI=$(sq "select id from menu_items where name='Chai'")
SLOT=$(sq "select id from pickup_slots where outlet_id='$OA' and date='$TOM' order by slot_start limit 1")
SLOTB=$(sq "select id from pickup_slots where outlet_id='$OB' and date='$TOM' order by slot_start limit 1")
mk() { sq "select (create_order_atomic('$1','$2','$3','[{\"menu_item_id\":\"$4\",\"quantity\":${5:-1}}]'::jsonb,'PAY_AT_PICKUP',null,${6:-null})).id"; }

echo "== order creation rules"
O1=$(mk $S1 $OA $SLOT $BURGER 2 "'k1'"); ok "order created" "-" "$O1"
ok "server prices it (90.50 x 2 = 181.00) and snapshots items" "181.00" "$(sq "select total_amount from orders where id='$O1'")"
ok "slot reserved" "1" "$(sq "select reserved_orders from pickup_slots where id='$SLOT'")"
ok "prep start precedes pickup" "t" "$(sq "select preparation_start_at < scheduled_pickup_at from orders where id='$O1'")"
ok "idempotency key returns the same order" "$O1" "$(sq "select (create_order_atomic('$S1','$OA','$SLOT','[{\"menu_item_id\":\"$BURGER\",\"quantity\":2}]'::jsonb,'PAY_AT_PICKUP',null,'k1')).id")"
ok "slot not double-reserved by idempotent retry" "1" "$(sq "select reserved_orders from pickup_slots where id='$SLOT'")"
ok "unavailable item rejected" "ITEM_UNAVAILABLE" "$(mk $S2 $OA $SLOT $SOLD 1)"
ok "item from another outlet rejected" "ITEM_NOT_FOUND" "$(mk $S2 $OA $SLOT $CHAI 1)"
ok "quantity 0 rejected" "INVALID_QUANTITY" "$(mk $S2 $OA $SLOT $BURGER 0)"
ok "past slot rejected" "SLOT_IN_PAST" "$(sq "update pickup_slots set date = date - 30 where id='$SLOTB'; select create_order_atomic('$S2','$OB','$SLOTB','[{\"menu_item_id\":\"$CHAI\",\"quantity\":1}]'::jsonb,'PAY_AT_PICKUP',null,null); ")"
sq "update pickup_slots set date = date + 30 where id='$SLOTB'" >/dev/null
ok "temporarily closed outlet rejected" "OUTLET_CLOSED" "$(sq "update outlets set is_temporarily_closed=true where id='$OB'; select create_order_atomic('$S2','$OB','$SLOTB','[{\"menu_item_id\":\"$CHAI\",\"quantity\":1}]'::jsonb,'PAY_AT_PICKUP',null,null)")"
sq "update outlets set is_temporarily_closed=false where id='$OB'" >/dev/null
out=$(mk $S2 $OA $SLOT $BURGER 1 2>&1); ok "client roles cannot call create_order_atomic" "permission denied" "$(as $S2 "select create_order_atomic('$S2','$OA','$SLOT','[]'::jsonb,'PAY_AT_PICKUP',null,null)")"

echo "== concurrency: 8 students race for the LAST seat"
SLOT2=$(sq "select id from pickup_slots where outlet_id='$OA' and date='$TOM' order by slot_start offset 1 limit 1")
sq "update pickup_slots set max_orders=1 where id='$SLOT2'" >/dev/null
rm -f /tmp/race.*; for i in 1 2 3 4 5 6 7 8; do ( mk $(id $i) $OA $SLOT2 $BURGER 1 > /tmp/race.$i 2>&1 ) & done; wait
WON=$(grep -lE '^[0-9a-f]{8}-[0-9a-f-]{27}$' /tmp/race.* 2>/dev/null | wc -l); FULL=$(grep -l "SLOT_FULL" /tmp/race.* | wc -l)
ok "exactly one winner" "1" "$WON"; ok "seven told SLOT_FULL" "7" "$FULL"
ok "slot reserved_orders = 1 (no overbooking)" "1" "$(sq "select reserved_orders from pickup_slots where id='$SLOT2'")"
ok "exactly one order row exists for that slot" "1" "$(sq "select count(*) from orders where pickup_slot_id='$SLOT2'")"

echo "== concurrency: same idempotency key sent 6x at once (double click / retry storm)"
SLOT3=$(sq "select id from pickup_slots where outlet_id='$OA' and date='$TOM' order by slot_start offset 2 limit 1")
rm -f /tmp/idem.*; for i in 1 2 3 4 5 6; do ( mk $S1 $OA $SLOT3 $BURGER 1 "'dup-key'" > /tmp/idem.$i 2>&1 ) & done; wait
ok "only one order created for the key" "1" "$(sq "select count(*) from orders where idempotency_key='dup-key'")"
ok "slot reserved once" "1" "$(sq "select reserved_orders from pickup_slots where id='$SLOT3'")"
nok "no caller got an unexpected error" "duplicate key" "$(cat /tmp/idem.* )"

echo "== row level security"
ok "student sees own order" "1" "$(as $S1 "select count(*) from orders where id='$O1'")"
ok "other student sees nothing" "0" "$(as $S2 "select count(*) from orders where id='$O1'")"
ok "vendor of the outlet sees it" "1" "$(as $VA "select count(*) from orders where id='$O1'")"
ok "vendor of ANOTHER outlet sees nothing" "0" "$(as $VB "select count(*) from orders where id='$O1'")"
ok "other student cannot read the order's items" "0" "$(as $S2 "select count(*) from order_items where order_id='$O1'")"
as $S1 "update orders set total_amount=1, order_status='COLLECTED' where id='$O1'" >/dev/null
ok "student cannot UPDATE orders directly (price/status tampering)" "181.00|PLACED" "$(sq "select total_amount||'|'||order_status from orders where id='$O1'")"
ok "student cannot promote themselves to admin" "FORBIDDEN_FIELD_CHANGE" "$(as $S1 "update profiles set role='admin' where id='$S1'")"
ok "student cannot un-suspend themselves" "FORBIDDEN_FIELD_CHANGE" "$(sq "update profiles set is_active=false where id='$S1'" >/dev/null; as $S1 "update profiles set is_active=true where id='$S1'")"
sq "update profiles set is_active=true where id='$S1'" >/dev/null
ok "student cannot INSERT orders directly" "row-level security" "$(as $S1 "insert into orders(order_number,student_id,outlet_id,pickup_slot_id,subtotal,total_amount,payment_method,scheduled_pickup_at) values ('X','$S1','$OA','$SLOT',1,1,'PAY_AT_PICKUP',now())")"
ok "vendor cannot edit another outlet's menu" "0" "$(as $VB "update menu_items set price=1 where id='$BURGER'; select count(*) from menu_items where id='$BURGER' and price=1")"
asc $VA "update menu_items set price=95 where id='$BURGER'" >/dev/null
ok "vendor can edit own outlet menu" "95.00" "$(sq "select price from menu_items where id='$BURGER'")"
ok "vendor cannot rename/deactivate own outlet" "FORBIDDEN_FIELD_CHANGE" "$(as $VA "update outlets set is_active=false where id='$OA'")"
ok "anyone can read menus (public)" "Burger" "$(as $S2 "select name from menu_items where id='$BURGER'")"
ok "student cannot read pickup token hashes" "0" "$(sq "insert into pickup_tokens(order_id,token_hash,expires_at) values ('$O1','h1',now()+interval '1 day')" >/dev/null; as $S1 "select count(*) from pickup_tokens")"
ok "student cannot read other students' notifications" "0" "$(sq "insert into notifications(user_id,title,message) values ('$S2','t','m')" >/dev/null; as $S1 "select count(*) from notifications where user_id='$S2'")"
ok "student cannot write feedback before collection" "row-level security" "$(as $S1 "insert into feedback(order_id,student_id,outlet_id,rating) values ('$O1','$S1','$OA',5)")"

echo "== state machine"
ok "student cannot use transition_order" "FORBIDDEN" "$(as $S1 "select transition_order('$O1','ACCEPTED')")"
ok "other outlet's vendor cannot transition" "FORBIDDEN" "$(as $VB "select transition_order('$O1','ACCEPTED')")"
ok "cannot skip PLACED -> READY" "INVALID_TRANSITION" "$(as $VA "select transition_order('$O1','READY')")"
ok "reject requires a reason" "REASON_REQUIRED" "$(as $VA "select transition_order('$O1','REJECTED','  ')")"
asc $VA "select transition_order('$O1','ACCEPTED')" | grep -q ACCEPTED; ok "vendor accepts own order" "ACCEPTED" "$(sq "select order_status from orders where id='$O1'")"
ok "accepting wrote a notification for the student" "1" "$(sq "select count(*) from notifications where order_id='$O1' and type='accepted'")"
ok "cannot go backwards ACCEPTED -> PLACED/ACCEPTED" "INVALID_TRANSITION" "$(as $VA "select transition_order('$O1','ACCEPTED')")"

echo "== cancellation, rejection and slot release"
O2=$(mk $S2 $OA $SLOT3 $BURGER 1 "'k2'")
sq "update pickup_slots set reserved_orders=2 where id='$SLOT3'" >/dev/null 2>&1
R0=$(sq "select reserved_orders from pickup_slots where id='$SLOT3'")
asc $VA "select transition_order('$O2','REJECTED','Out of stock')" >/dev/null
ok "rejection releases the slot seat" "$((R0-1))" "$(sq "select reserved_orders from pickup_slots where id='$SLOT3'")"
sq "update orders set payment_status='PAID' where id='$O1'" >/dev/null
sq "update orders set scheduled_pickup_at = now() + interval '3 hours' where id='$O1'" >/dev/null
ok "student can cancel eligible order; paid -> REFUND_PENDING" "REFUND_PENDING" "$(asc $S1 "select payment_status from cancel_order('$O1')")"
O3=$(mk $S2 $OA $SLOT $BURGER 1 "'k3'"); asc $VA "select transition_order('$O3','ACCEPTED')" >/dev/null; asc $VA "select transition_order('$O3','PREPARING')" >/dev/null
ok "cannot cancel after preparation begins" "CANNOT_CANCEL_AFTER_PREPARATION" "$(as $S2 "select cancel_order('$O3')")"
ok "other student cannot cancel someone else's order" "ORDER_NOT_FOUND" "$(as $S1 "select cancel_order('$O3')")"

echo "== QR pickup verification"
asc $VA "select transition_order('$O3','READY')" >/dev/null
sq "insert into pickup_tokens(order_id,token_hash,expires_at) values ('$O3','tok-O3',now()+interval '1 day')" >/dev/null
ok "unknown token rejected" "INVALID_TOKEN" "$(as $VA "select verify_pickup('$OA','nope')")"
ok "wrong outlet vendor cannot verify" "FORBIDDEN" "$(as $VB "select verify_pickup('$OA','tok-O3')")"
sq "update orders set scheduled_pickup_at = now() - interval '2 hours' where id='$O3'" >/dev/null
ok "after grace period -> PICKUP_EXPIRED" "PICKUP_EXPIRED" "$(as $VA "select verify_pickup('$OA','tok-O3')")"
sq "update orders set scheduled_pickup_at = now() + interval '5 minutes' where id='$O3'" >/dev/null
ok "valid scan marks COLLECTED" "COLLECTED" "$(asc $VA "select order_status from verify_pickup('$OA','tok-O3')")"
ok "pay-at-pickup becomes PAID only after collection" "PAID" "$(sq "select payment_status from orders where id='$O3'")"
ok "second scan -> ALREADY_COLLECTED" "ALREADY_COLLECTED" "$(as $VA "select verify_pickup('$OA','tok-O3')")"
O4=$(mk $S2 $OA $SLOT $BURGER 1 "'k4'"); sq "insert into pickup_tokens(order_id,token_hash,expires_at) values ('$O4','tok-O4',now()+interval '1 day')" >/dev/null
ok "student arrives early (not READY) -> NOT_READY" "NOT_READY" "$(as $VA "select verify_pickup('$OA','tok-O4')")"

echo "== concurrency: two vendors scan the same QR at once"
sq "update orders set order_status='READY', scheduled_pickup_at=now()+interval '5 minutes' where id='$O4'" >/dev/null
rm -f /tmp/scan.*; for i in 1 2 3; do ( asc $VA "select order_status from verify_pickup('$OA','tok-O4')" > /tmp/scan.$i 2>&1 ) & done; wait
ok "exactly one scan succeeds" "1" "$(grep -l '^COLLECTED' /tmp/scan.* | wc -l)"
ok "the others get ALREADY_COLLECTED" "2" "$(grep -l 'ALREADY_COLLECTED' /tmp/scan.* | wc -l)"

echo "== sweepers & misc"
nok "popular_items has no student columns" "student" "$(sq "select string_agg(parameter_name,',') from information_schema.parameters where specific_schema='public' and specific_name like 'popular_items%' and parameter_mode='OUT'")"
sq "update orders set order_status='READY', scheduled_pickup_at=now()-interval '3 hours' where id='$O4'" >/dev/null
ok "expire_uncollected marks missed pickups" "1" "$(sq "select expire_uncollected()")"
ok "student is notified about the missed pickup" "1" "$(sq "select count(*) from notifications where order_id='$O4' and type='uncollected'")"
sq "update orders set order_status='ACCEPTED', scheduled_pickup_at=now()+interval '4 minutes' where id='$O1'" >/dev/null
ok "pickup reminder sent once" "1" "$(sq "select notify_upcoming_pickups()")"
ok "pickup reminder not repeated" "0" "$(sq "select notify_upcoming_pickups()")"
ok "slot interval change rebuilds future EMPTY slots, keeps booked ones" "t" "$(sq "update outlets set slot_interval_minutes=30 where id='$OA'; select exists(select 1 from pickup_slots where outlet_id='$OA' and id='$SLOT')")"

echo "== abandoned online payments & late payment"
sq "select ensure_slots('$OA','$TOM')" >/dev/null
SL4=$(sq "select id from pickup_slots where outlet_id='$OA' and date='$TOM' and reserved_orders=0 and max_orders>=2 order by slot_start desc limit 1")
OP=$(sq "select (create_order_atomic('$S1','$OA','$SL4','[{\"menu_item_id\":\"$BURGER\",\"quantity\":1}]'::jsonb,'ONLINE',null,'kp1')).id")
OQ=$(sq "select (create_order_atomic('$S2','$OA','$SL4','[{\"menu_item_id\":\"$BURGER\",\"quantity\":1}]'::jsonb,'PAY_AT_PICKUP',null,'kp2')).id")
sq "update orders set created_at = now() - interval '40 minutes' where id in ('$OP','$OQ')" >/dev/null
ok "fresh online order is NOT expired" "0" "$(sq "select expire_abandoned_payments(60)")"
ok "stale unpaid ONLINE order expires (pay-at-pickup untouched)" "1" "$(sq "select expire_abandoned_payments()")"
ok "expired order status" "EXPIRED|FAILED" "$(sq "select order_status||'|'||payment_status from orders where id='$OP'")"
ok "pay-at-pickup order still PLACED" "PLACED" "$(sq "select order_status from orders where id='$OQ'")"
ok "slot seat released for the expired order (1 left)" "1" "$(sq "select reserved_orders from pickup_slots where id='$SL4'")"
ok "student told it expired" "1" "$(sq "select count(*) from notifications where order_id='$OP' and type='expired'")"
ok "sweeper is idempotent" "0" "$(sq "select expire_abandoned_payments()")"
ok "late payment on expired order -> REFUND_PENDING, never PAID" "REFUND_PENDING" "$(sq "update orders set payment_status='PAID' where id='$OP'; select payment_status from orders where id='$OP'")"
ok "clients cannot run the sweeper" "permission denied" "$(as $S1 "select expire_abandoned_payments()")"

echo; echo "passed: $PASS   failed: $FAIL"; [ $FAIL -eq 0 ]
