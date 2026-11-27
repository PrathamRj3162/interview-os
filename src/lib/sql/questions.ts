/**
 * SQL lab questions, written for Interview OS. Graded by running your query and the reference on the same seeded
 * database and comparing result sets (column names don't matter; row order only when `ordered`). Each question has an
 * indexing follow-up. Shipped as draft until approved on /review.
 */
import { contentId, type ContentMeta, type ContentStatus } from "@/lib/content/types";

export type SqlQuestion = {
  slug: string; schema: string; title: string; prompt: string; level: "Easy" | "Medium" | "Hard";
  topics: string[]; reference: string; ordered?: boolean;
  index: { q: string; a: string };
  version?: number; status?: ContentStatus;
};

const q = (slug: string, schema: string, level: SqlQuestion["level"], topics: string[], title: string, prompt: string, reference: string, index: [string, string], ordered = false): SqlQuestion =>
  ({ slug, schema, level, topics, title, prompt, reference, ordered, index: { q: index[0], a: index[1] } });

export const SQL_QUESTIONS: SqlQuestion[] = [
  // ── company ──
  q("second-highest-salary", "company", "Easy", ["subquery", "nth-highest"], "Second-highest salary", "Return the second-highest distinct salary as a single value (one row, one column).",
    "select max(salary) from employees where salary < (select max(salary) from employees)", ["Which index helps max(salary)?", "An index on employees(salary): max and 'max below X' become index lookups instead of scans."]),
  q("nth-highest-dense", "company", "Medium", ["window", "nth-highest"], "Third-highest distinct salary", "Return the third-highest DISTINCT salary (ties count once).",
    "select salary from (select salary, dense_rank() over (order by salary desc) r from employees) t where r = 3 group by salary", ["Does an index help a window function over the whole table?", "Only somewhat: an index on salary can feed rows in sorted order and avoid the sort, but every row is still read."]),
  q("employees-earning-more-than-manager", "company", "Easy", ["self-join"], "Earning more than their manager", "List the names of employees who earn more than their manager.",
    "select e.name from employees e join employees m on e.manager_id = m.id where e.salary > m.salary", ["Which index speeds the self-join?", "employees(id) is the primary key; the join probes managers by id, so the existing PK index is enough."]),
  q("dept-headcount-including-empty", "company", "Easy", ["left-join", "group-by"], "Headcount per department", "For every department (including ones with no employees), return the department name and its number of employees.",
    "select d.name, count(e.id) from departments d left join employees e on e.dept_id = d.id group by d.id, d.name", ["Which index helps counting employees per department?", "An index on employees(dept_id) lets the join find each department's employees without scanning."]),
  q("top-earner-per-dept", "company", "Medium", ["window", "top-n-per-group"], "Top earner per department", "For each department that has employees, return the department id and the name of its highest-paid employee. If there's a tie, return every tied employee.",
    "select dept_id, name from (select dept_id, name, rank() over (partition by dept_id order by salary desc) r from employees where dept_id is not null) t where r = 1", ["Which composite index fits this query?", "employees(dept_id, salary desc): rows arrive grouped and sorted, so the window needs no extra sort."]),
  q("no-department", "company", "Easy", ["null"], "Employees without a department", "List the names of employees who have no department.",
    "select name from employees where dept_id is null", ["Why does 'dept_id = null' return nothing?", "Comparisons with NULL are unknown, never true; use IS NULL. A B-tree index can still serve IS NULL lookups in Postgres."]),
  q("duplicate-emails", "company", "Easy", ["group-by", "having", "duplicates"], "Duplicate emails", "Return each email address that belongs to more than one employee.",
    "select email from employees where email is not null group by email having count(*) > 1", ["How would you prevent duplicates going forward?", "A unique index on employees(email) (NULLs are allowed more than once in Postgres)."]),
  q("salary-above-dept-average", "company", "Medium", ["correlated-subquery"], "Above their department's average", "List the names of employees who earn more than the average salary of their own department.",
    "select e.name from employees e where e.salary > (select avg(x.salary) from employees x where x.dept_id = e.dept_id)", ["How can you avoid re-running the subquery for every row?", "Precompute averages once (a CTE grouped by dept_id) and join; an index on employees(dept_id) helps either way."]),
  q("running-payroll", "company", "Medium", ["window", "running-total"], "Running payroll by hire date", "Return each employee's name and the running total of salaries in order of hire date (earliest first, ties by id). Order the output that way.",
    "select name, sum(salary) over (order by hired_on, id) from employees order by hired_on, id", ["Which index matches the window's ordering?", "employees(hired_on, id) delivers rows already in window order."], true),
  q("managers-with-3-reports", "company", "Easy", ["group-by", "having"], "Managers with at least 3 reports", "Return the names of managers who have at least three direct reports.",
    "select m.name from employees m join employees e on e.manager_id = m.id group by m.id, m.name having count(*) >= 3", ["Which index helps count direct reports?", "An index on employees(manager_id)."]),
  q("hired-per-year", "company", "Easy", ["dates", "group-by"], "Hires per year", "Return each hiring year and how many employees were hired that year, ordered by year.",
    "select extract(year from hired_on)::int as yr, count(*) from employees group by yr order by yr", ["Can an index on hired_on help group by year?", "Not directly for the expression; an expression index on extract(year from hired_on) can, but for small tables a scan is fine."], true),
  q("salary-bands", "company", "Medium", ["case"], "Salary bands", "Return the number of employees in each band: 'low' (< 100000), 'mid' (100000–199999) and 'high' (≥ 200000). Return the band and the count.",
    "select case when salary < 100000 then 'low' when salary < 200000 then 'mid' else 'high' end band, count(*) from employees group by band", ["Would an index help here?", "No: every row is classified, so a sequential scan is right."]),
  q("org-chain", "company", "Hard", ["recursive-cte"], "Everyone under Bilal", "Return the names of everyone who reports to Bilal directly or indirectly.",
    "with recursive t as (select id from employees where name = 'Bilal' union all select e.id from employees e join t on e.manager_id = t.id) select name from employees where id in (select id from t) and name <> 'Bilal'", ["Which index makes each recursion step fast?", "employees(manager_id): each step looks up the reports of the previous level."]),
  q("second-highest-per-dept", "company", "Hard", ["window", "nth-highest"], "Second-highest distinct salary per department", "For each department, return the department id and its second-highest distinct salary. Skip departments that don't have one.",
    "select dept_id, salary from (select distinct dept_id, salary, dense_rank() over (partition by dept_id order by salary desc) r from employees where dept_id is not null) t where r = 2", ["Which index fits?", "employees(dept_id, salary desc)."]),
  q("dept-city-unknown", "company", "Easy", ["left-join", "null"], "Employees in departments without a city", "List employees whose department has no city recorded.",
    "select e.name from employees e join departments d on d.id = e.dept_id where d.city is null", ["Inner or left join here?", "Inner: employees with no department shouldn't appear. Index on employees(dept_id) helps the join."]),
  // ── shop ──
  q("never-ordered", "shop", "Easy", ["anti-join"], "Customers who never ordered", "Return the names of customers who have never placed an order.",
    "select c.name from customers c where not exists (select 1 from orders o where o.customer_id = c.id)", ["Which index makes NOT EXISTS fast?", "orders(customer_id): each customer is one index probe."]),
  q("order-totals", "shop", "Easy", ["join", "group-by"], "Order totals", "For every order, return the order id and its total (sum of price × quantity).",
    "select oi.order_id, sum(p.price * oi.qty) from order_items oi join products p on p.id = oi.product_id group by oi.order_id", ["Which keys does this join use?", "products(id) primary key; order_items(order_id, product_id) primary key already covers grouping by order."]),
  q("unpaid-delivered", "shop", "Medium", ["anti-join"], "Delivered but unpaid", "Return the ids of delivered orders that have no payment.",
    "select o.id from orders o where o.status = 'delivered' and not exists (select 1 from payments p where p.order_id = o.id)", ["What index supports this?", "payments(order_id) for the anti-join; orders(status) only if few rows are 'delivered'."]),
  q("duplicate-payments", "shop", "Medium", ["duplicates", "group-by"], "Duplicate payments", "Return order ids that have more than one payment with the same amount on the same day.",
    "select order_id from payments group by order_id, amount, paid_on having count(*) > 1", ["How would you stop duplicate payments being recorded?", "A unique idempotency key column with a unique index (the amount/day combination isn't a safe key)."]),
  q("top-customer-by-spend", "shop", "Medium", ["join", "group-by", "limit"], "Top customer by spend", "Return the name of the customer with the highest total paid amount (sum of payments). Assume there's one.",
    "select c.name from customers c join orders o on o.customer_id = c.id join payments p on p.order_id = o.id group by c.id, c.name order by sum(p.amount) desc limit 1", ["Which indexes help the joins?", "orders(customer_id) and payments(order_id)."]),
  q("category-revenue", "shop", "Medium", ["join", "group-by"], "Revenue per category (delivered orders)", "For each product category, return the category and revenue (price × qty) from delivered orders only.",
    "select p.category, sum(p.price * oi.qty) from orders o join order_items oi on oi.order_id = o.id join products p on p.id = oi.product_id where o.status = 'delivered' group by p.category", ["Where would a filter index help?", "A partial index on orders(id) where status = 'delivered' if delivered orders are a small slice."]),
  q("monthly-orders", "shop", "Easy", ["dates", "group-by"], "Orders per month", "Return each month (as 'YYYY-MM') and the number of orders placed, ordered by month.",
    "select to_char(ordered_on, 'YYYY-MM') m, count(*) from orders group by m order by m", ["Index for a date-range report?", "orders(ordered_on) for range filters like 'last 30 days'."], true),
  q("repeat-customers", "shop", "Easy", ["group-by", "having"], "Repeat customers", "Return the names of customers with at least two orders that weren't cancelled.",
    "select c.name from customers c join orders o on o.customer_id = c.id where o.status <> 'cancelled' group by c.id, c.name having count(*) >= 2", ["Which index makes this fast, and why?", "orders(customer_id)."]),
  q("products-never-sold", "shop", "Easy", ["anti-join"], "Products never sold", "Return product names that never appear in any order.",
    "select name from products p where not exists (select 1 from order_items oi where oi.product_id = p.id)", ["The PK of order_items is (order_id, product_id). Does it help this query?", "No — product_id isn't the leading column. Add an index on order_items(product_id)."]),
  q("second-order-date", "shop", "Medium", ["window"], "Each customer's second order", "For customers with at least two orders, return the customer id and the date of their second order.",
    "select customer_id, ordered_on from (select customer_id, ordered_on, row_number() over (partition by customer_id order by ordered_on, id) rn from orders) t where rn = 2", ["Composite index?", "orders(customer_id, ordered_on)."]),
  q("days-between-orders", "shop", "Hard", ["window", "lag", "dates"], "Gap between consecutive orders", "For each order after a customer's first, return the order id and the number of days since that customer's previous order.",
    "select id, ordered_on - prev from (select id, ordered_on, lag(ordered_on) over (partition by customer_id order by ordered_on, id) prev from orders) t where prev is not null", ["Composite index?", "orders(customer_id, ordered_on) feeds LAG without sorting."]),
  q("city-null-trap", "shop", "Easy", ["null"], "Customers not in Delhi", "Return the names of customers whose city is not Delhi — including customers with no city.",
    "select name from customers where city is distinct from 'Delhi'", ["Why does city <> 'Delhi' miss someone?", "NULL <> 'Delhi' is unknown, so that row is filtered out; IS DISTINCT FROM treats NULL as a value."]),
  q("avg-basket-size", "shop", "Medium", ["subquery", "aggregation"], "Average items per order", "Return the average number of items (sum of qty) per order, rounded to 2 decimals, across all orders that have items.",
    "select round(avg(n), 2) from (select order_id, sum(qty) n from order_items group by order_id) t", ["Can this use an index-only scan?", "Yes if an index covers (order_id, qty); otherwise the PK plus table reads."]),
  q("pct-upi", "shop", "Medium", ["case", "aggregation"], "Share of payments by UPI", "Return the percentage of payment rows made by UPI, rounded to 1 decimal.",
    "select round(100.0 * count(*) filter (where method = 'upi') / count(*), 1) from payments", ["Which index makes this fast, and why?", "Not needed: one pass over a small table."]),
  q("orders-with-all-stationery", "shop", "Hard", ["relational-division"], "Orders containing every stationery product", "Return the ids of orders that include every product in the 'stationery' category.",
    "select oi.order_id from order_items oi join products p on p.id = oi.product_id where p.category = 'stationery' group by oi.order_id having count(distinct oi.product_id) = (select count(*) from products where category = 'stationery')", ["Which index makes this fast, and why?", "products(category) for the count and the filter; order_items PK covers the grouping."]),
  // ── rides ──
  q("completed-per-driver", "rides", "Easy", ["group-by", "left-join"], "Completed trips per driver", "Return every driver's name and their number of completed trips (0 if none).",
    "select d.name, count(t.id) filter (where t.completed) from drivers d left join trips t on t.driver_id = d.id group by d.id, d.name", ["Which index makes this fast, and why?", "trips(driver_id)."]),
  q("avg-rating-ignoring-null", "rides", "Easy", ["null", "aggregation"], "Average rating per driver", "Return each driver's id and their average rating rounded to 2 decimals, considering only rated trips. Skip drivers with no ratings.",
    "select driver_id, round(avg(rating), 2) from trips where rating is not null group by driver_id", ["Does AVG count NULL ratings?", "No, aggregates skip NULLs; COUNT(*) would count them but COUNT(rating) wouldn't."]),
  q("cancellation-rate", "rides", "Medium", ["case", "aggregation"], "Cancellation rate by city", "Return each driver city and the percentage of its trips that were not completed, rounded to 1 decimal.",
    "select d.city, round(100.0 * count(*) filter (where not t.completed) / count(*), 1) from trips t join drivers d on d.id = t.driver_id group by d.city", ["Which index makes this fast, and why?", "trips(driver_id) for the join."]),
  q("peak-hour", "rides", "Medium", ["dates", "group-by"], "Busiest request hour", "Return the hour of day (0–23) with the most trip requests and the count. Assume one busiest hour.",
    "select extract(hour from requested_at)::int h, count(*) from trips group by h order by count(*) desc limit 1", ["Which index makes this fast, and why?", "An expression index on extract(hour from requested_at) helps only if you filter by hour."]),
  q("rider-first-trip", "rides", "Easy", ["window"], "Each rider's first trip", "Return each rider's id and the id of their first requested trip.",
    "select rider_id, id from (select rider_id, id, row_number() over (partition by rider_id order by requested_at) rn from trips) t where rn = 1", ["Composite index?", "trips(rider_id, requested_at)."]),
  q("earnings-rank", "rides", "Medium", ["window", "rank"], "Rank drivers by earnings", "Return each driver's id, total fare from completed trips, and their rank by that total (highest = 1, ties share a rank). Order by rank, then driver id.",
    "select driver_id, sum(fare) total, rank() over (order by sum(fare) desc) from trips where completed group by driver_id order by 3, 1", ["Which index makes this fast, and why?", "trips(driver_id) where completed (a partial index)."], true),
  q("consecutive-day-riders", "rides", "Hard", ["window", "lag", "dates"], "Riders who rode on consecutive days", "Return the ids of riders who completed trips on two consecutive calendar days.",
    "select distinct rider_id from (select rider_id, requested_at::date d, lag(requested_at::date) over (partition by rider_id order by requested_at) prev from trips where completed) t where d - prev = 1", ["Which index makes this fast, and why?", "trips(rider_id, requested_at)."]),
  q("fare-per-km", "rides", "Easy", ["arithmetic", "null"], "Fare per km", "For completed trips, return the trip id and fare per km rounded to 2 decimals.",
    "select id, round(fare / km, 2) from trips where completed and km > 0", ["Why guard against km = 0 or NULL?", "Division by zero errors and NULL propagates; filtering avoids both."]),
  q("drivers-same-city-riders", "rides", "Medium", ["join"], "Trips within the same city", "Return trip ids where the driver's city equals the rider's city.",
    "select t.id from trips t join drivers d on d.id = t.driver_id join riders r on r.id = t.rider_id where d.city = r.city", ["Which index makes this fast, and why?", "Primary keys on drivers and riders serve the joins."]),
  q("cumulative-earnings", "rides", "Hard", ["window", "running-total"], "Cumulative earnings per driver", "For completed trips, return driver id, trip id and the driver's cumulative fare up to and including that trip, in request order per driver. Order by driver id, then request time.",
    "select driver_id, id, sum(fare) over (partition by driver_id order by requested_at) from trips where completed order by driver_id, requested_at", ["Composite index?", "trips(driver_id, requested_at)."], true),
  // ── social ──
  q("mutual-follows", "social", "Medium", ["self-join"], "Mutual follows", "Return pairs of user ids who follow each other, each pair once with the smaller id first.",
    "select a.follower_id, a.followee_id from follows a join follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id where a.follower_id < a.followee_id", ["Does the PK help the reverse lookup?", "Yes: (follower_id, followee_id) is exactly the lookup for the reverse edge."]),
  q("follower-counts", "social", "Easy", ["left-join", "group-by"], "Follower counts", "Return every user's handle and number of followers (0 if none).",
    "select u.handle, count(f.follower_id) from users u left join follows f on f.followee_id = u.id group by u.id, u.handle", ["Which index makes this fast, and why?", "follows(followee_id) — the PK leads with follower_id, so it doesn't help this direction."]),
  q("posts-without-likes", "social", "Easy", ["anti-join"], "Posts without likes", "Return the ids of posts that have no likes.",
    "select id from posts p where not exists (select 1 from likes l where l.post_id = p.id)", ["Which index makes this fast, and why?", "likes(post_id) (the PK leads with user_id)."]),
  q("most-liked-post", "social", "Easy", ["group-by", "limit"], "Most-liked post", "Return the id and like count of the most-liked post. Assume one.",
    "select post_id, count(*) from likes group by post_id order by count(*) desc limit 1", ["Which index makes this fast, and why?", "likes(post_id) makes the grouping cheap."]),
  q("feed-for-ana", "social", "Medium", ["join", "ordering"], "Ana's feed", "Return the ids of posts by people ana follows, newest first.",
    "select p.id from posts p join follows f on f.followee_id = p.user_id join users u on u.id = f.follower_id where u.handle = 'ana' order by p.posted_at desc", ["Composite index?", "posts(user_id, posted_at desc) — fetch each followee's latest posts in order."], true),
  q("never-posted-but-liked", "social", "Easy", ["exists"], "Likers who never post", "Return handles of users who have liked something but never posted.",
    "select u.handle from users u where exists (select 1 from likes l where l.user_id = u.id) and not exists (select 1 from posts p where p.user_id = u.id)", ["Which index makes this fast, and why?", "posts(user_id)."]),
  q("friends-of-friends", "social", "Hard", ["self-join", "anti-join"], "Suggestions for ana", "Suggest users for ana: people followed by someone ana follows, excluding ana and people ana already follows. Return handles.",
    "select distinct u.handle from follows f1 join follows f2 on f2.follower_id = f1.followee_id join users u on u.id = f2.followee_id where f1.follower_id = 1 and f2.followee_id <> 1 and not exists (select 1 from follows x where x.follower_id = 1 and x.followee_id = f2.followee_id)", ["Which index makes this fast, and why?", "The follows PK (follower_id, followee_id) serves every step here."]),
  q("likes-within-a-day", "social", "Medium", ["dates", "join"], "Likes within 24 hours", "Return the number of likes that happened within 24 hours of the post being published.",
    "select count(*) from likes l join posts p on p.id = l.post_id where l.liked_at - p.posted_at <= interval '24 hours'", ["Which index makes this fast, and why?", "posts(id) PK for the join; nothing helps the interval comparison itself."]),
  // ── library ──
  q("overdue-open-loans", "library", "Easy", ["null", "dates"], "Overdue open loans", "Return loan ids that are still not returned and were due before 2024-10-12.",
    "select id from loans where returned_on is null and due_on < date '2024-10-12'", ["Which index makes this fast, and why?", "A partial index on loans(due_on) where returned_on is null."]),
  q("late-returns-per-member", "library", "Medium", ["case", "group-by"], "Late returns per member", "Return each member's name and how many of their returned loans came back after the due date (0 if none).",
    "select m.name, count(l.id) filter (where l.returned_on > l.due_on) from members m left join loans l on l.member_id = m.id group by m.id, m.name", ["Which index makes this fast, and why?", "loans(member_id)."]),
  q("most-borrowed-author", "library", "Medium", ["join", "group-by"], "Most borrowed author", "Return the author whose books were borrowed most often, and the count. Assume one.",
    "select b.author, count(*) from loans l join books b on b.id = l.book_id group by b.author order by count(*) desc limit 1", ["Which index makes this fast, and why?", "loans(book_id)."]),
  q("never-borrowed", "library", "Easy", ["anti-join"], "Books never borrowed", "Return titles of books that have never been borrowed.",
    "select title from books b where not exists (select 1 from loans l where l.book_id = b.id)", ["Which index makes this fast, and why?", "loans(book_id)."]),
  q("days-late-fine", "library", "Hard", ["case", "dates", "aggregation"], "Fines owed", "Fines are ₹10 per day late for returned books. Return each member id and their total fine, only for members who owe something.",
    "select member_id, sum((returned_on - due_on) * 10) from loans where returned_on > due_on group by member_id", ["Which index makes this fast, and why?", "Not needed for a small table; a partial index where returned_on > due_on isn't possible (it compares columns), so precompute if this were large."]),
];

export const SQL_QUESTION_BY_SLUG: Record<string, SqlQuestion> = Object.fromEntries(SQL_QUESTIONS.map((x) => [x.slug, x]));
export const sqlMeta = (x: SqlQuestion): ContentMeta => ({ id: contentId("sql-question", x.slug), version: x.version ?? 1, type: "sql-question", difficulty: x.level === "Easy" ? "starter" : x.level === "Medium" ? "intermediate" : "advanced", tags: ["sql", ...x.topics], status: x.status ?? "draft" });
