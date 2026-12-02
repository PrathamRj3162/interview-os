/**
 * SQL lab schemas: five small, seeded databases (original data) that run in the browser with PGlite (Postgres in
 * WebAssembly). Data includes ties, NULLs and duplicates on purpose, so the classic traps show up.
 */
export type SqlSchema = { slug: string; title: string; description: string; ddl: string; seed: string };

export const SQL_SCHEMAS: SqlSchema[] = [
  {
    slug: "company", title: "Company (employees and departments)", description: "Employees with managers, departments and salaries. Two employees share the second-highest salary; one has no department; one has no manager.",
    ddl: `
create table departments (id int primary key, name text not null, city text);
create table employees (
  id int primary key, name text not null, dept_id int references departments(id), manager_id int references employees(id),
  salary int not null, hired_on date not null, email text
);`,
    seed: `
insert into departments values (1,'Engineering','Bengaluru'),(2,'Sales','Mumbai'),(3,'Support','Pune'),(4,'Research',null);
insert into employees values
 (1,'Asha',1,null,250000,'2018-04-02','asha@co.in'),
 (2,'Bilal',1,1,180000,'2019-07-15','bilal@co.in'),
 (3,'Chen',1,1,180000,'2020-01-10','chen@co.in'),
 (4,'Divya',1,2,120000,'2021-03-01','divya@co.in'),
 (5,'Esha',2,1,150000,'2019-11-20','esha@co.in'),
 (6,'Farhan',2,5,90000,'2022-02-14','farhan@co.in'),
 (7,'Gita',2,5,90000,'2022-06-30',null),
 (8,'Hari',3,1,60000,'2023-01-09','hari@co.in'),
 (9,'Isha',3,8,65000,'2023-05-22','isha@co.in'),
 (10,'Jay',null,1,110000,'2021-09-05','jay@co.in'),
 (11,'Kiran',1,2,120000,'2022-08-18','asha@co.in'),
 (12,'Lata',4,1,140000,'2017-06-01','lata@co.in');`,
  },
  {
    slug: "shop", title: "Shop (customers, orders, payments)", description: "An online shop: customers, products, orders with line items and payments. Some orders are unpaid; one customer never ordered; one payment is a duplicate.",
    ddl: `
create table customers (id int primary key, name text not null, city text, joined_on date not null);
create table products (id int primary key, name text not null, category text not null, price numeric(10,2) not null);
create table orders (id int primary key, customer_id int not null references customers(id), ordered_on date not null, status text not null);
create table order_items (order_id int references orders(id), product_id int references products(id), qty int not null, primary key (order_id, product_id));
create table payments (id int primary key, order_id int references orders(id), amount numeric(10,2) not null, paid_on date not null, method text not null);`,
    seed: `
insert into customers values (1,'Anu','Delhi','2024-01-05'),(2,'Ben','Mumbai','2024-02-11'),(3,'Cyra','Delhi','2024-03-20'),(4,'Dev','Chennai','2024-05-01'),(5,'Ela',null,'2024-06-15');
insert into products values (1,'Kettle','home',1499.00),(2,'Mug','home',299.00),(3,'Headphones','audio',2999.00),(4,'Speaker','audio',4999.00),(5,'Notebook','stationery',99.00),(6,'Pen','stationery',49.00),(7,'Lamp','home',899.00);
insert into orders values (101,1,'2024-07-01','delivered'),(102,1,'2024-07-15','delivered'),(103,2,'2024-07-20','cancelled'),(104,3,'2024-08-02','delivered'),(105,2,'2024-08-10','shipped'),(106,3,'2024-08-11','delivered'),(107,4,'2024-09-03','placed'),(108,1,'2024-09-04','delivered'),(109,4,'2024-09-20','delivered');
insert into order_items values (101,1,1),(101,2,2),(102,5,10),(102,6,10),(103,4,1),(104,3,1),(104,2,1),(105,4,1),(106,2,4),(107,1,1),(108,3,2),(108,5,1),(109,6,3);
insert into payments values (1,101,2097.00,'2024-07-01','upi'),(2,102,1480.00,'2024-07-15','card'),(3,104,3298.00,'2024-08-02','upi'),(4,105,4999.00,'2024-08-10','card'),(5,106,1196.00,'2024-08-11','upi'),(6,106,1196.00,'2024-08-11','upi'),(7,108,6097.00,'2024-09-04','netbanking');`,
  },
  {
    slug: "rides", title: "Rides (drivers, riders, trips)", description: "Ride-hailing trips with timestamps, fares and ratings. Some trips were cancelled (no fare); some ratings are missing.",
    ddl: `
create table drivers (id int primary key, name text not null, city text not null, joined_on date not null);
create table riders (id int primary key, name text not null, city text not null);
create table trips (
  id int primary key, driver_id int references drivers(id), rider_id int references riders(id),
  requested_at timestamp not null, completed boolean not null, fare numeric(8,2), rating int check (rating between 1 and 5), km numeric(6,1)
);`,
    seed: `
insert into drivers values (1,'Ravi','Bengaluru','2023-01-10'),(2,'Sana','Bengaluru','2023-06-01'),(3,'Tom','Mumbai','2024-02-20'),(4,'Uma','Mumbai','2024-08-15');
insert into riders values (1,'Vik','Bengaluru'),(2,'Wen','Bengaluru'),(3,'Xavi','Mumbai'),(4,'Yash','Mumbai');
insert into trips values
 (1,1,1,'2024-10-01 08:10',true,220.00,5,8.2),(2,1,2,'2024-10-01 09:30',true,180.00,4,6.0),(3,2,1,'2024-10-01 18:45',false,null,null,null),
 (4,2,2,'2024-10-02 08:05',true,310.00,null,11.5),(5,3,3,'2024-10-02 10:00',true,150.00,3,4.8),(6,3,4,'2024-10-03 21:15',true,400.00,5,14.0),
 (7,1,1,'2024-10-03 08:20',true,230.00,5,8.4),(8,4,3,'2024-10-04 12:00',false,null,null,null),(9,2,1,'2024-10-05 19:10',true,260.00,2,9.1),
 (10,1,2,'2024-10-06 07:55',true,175.00,4,5.9),(11,3,4,'2024-10-06 22:40',true,420.00,4,15.2),(12,4,4,'2024-10-07 09:00',true,140.00,5,4.1),(13,3,1,'2024-10-08 15:30',true,300.00,4,10.0);`,
  },
  {
    slug: "social", title: "Social (users, follows, posts, likes)", description: "A small social network: who follows whom, posts and likes. Some users have no posts; one post has no likes; follows are directed.",
    ddl: `
create table users (id int primary key, handle text unique not null, joined_on date not null);
create table follows (follower_id int references users(id), followee_id int references users(id), since date not null, primary key (follower_id, followee_id));
create table posts (id int primary key, user_id int references users(id), body text not null, posted_at timestamp not null);
create table likes (user_id int references users(id), post_id int references posts(id), liked_at timestamp not null, primary key (user_id, post_id));`,
    seed: `
insert into users values (1,'ana','2024-01-01'),(2,'bo','2024-01-15'),(3,'cy','2024-02-01'),(4,'di','2024-03-10'),(5,'ed','2024-04-22');
insert into follows values (1,2,'2024-02-01'),(2,1,'2024-02-02'),(1,3,'2024-02-10'),(3,1,'2024-03-01'),(4,1,'2024-03-11'),(4,2,'2024-03-12'),(5,4,'2024-05-01'),(2,3,'2024-05-02'),(3,5,'2024-05-03');
insert into posts values (10,1,'hello world','2024-05-01 10:00'),(11,1,'second post','2024-05-03 12:00'),(12,2,'bo here','2024-05-04 09:00'),(13,3,'cy writes','2024-05-05 18:30'),(14,2,'another one','2024-05-06 08:15'),(15,4,'first!','2024-05-07 20:00');
insert into likes values (2,10,'2024-05-01 11:00'),(3,10,'2024-05-01 12:00'),(4,10,'2024-05-02 08:00'),(1,12,'2024-05-04 10:00'),(4,12,'2024-05-04 11:00'),(1,13,'2024-05-05 19:00'),(5,15,'2024-05-08 07:00'),(2,13,'2024-05-06 09:00');`,
  },
  {
    slug: "library", title: "Library (books, members, loans)", description: "Books, members and loans with due and return dates. Some loans are still open; some were returned late; one book was never borrowed.",
    ddl: `
create table books (id int primary key, title text not null, author text not null, genre text not null, published int);
create table members (id int primary key, name text not null, plan text not null);
create table loans (id int primary key, book_id int references books(id), member_id int references members(id), borrowed_on date not null, due_on date not null, returned_on date);`,
    seed: `
insert into books values (1,'Midnight Rails','R. Iyer','fiction',2015),(2,'Graph Theory for All','M. Shah','science',2019),(3,'Monsoon Letters','R. Iyer','fiction',2021),(4,'The Quiet Compiler','A. Das','tech',2020),(5,'Bits and Pieces','A. Das','tech',2022),(6,'Unread Classic','P. Rao','fiction',1998);
insert into members values (1,'Neel','basic'),(2,'Ojas','premium'),(3,'Pia','basic'),(4,'Quinn','premium');
insert into loans values
 (1,1,1,'2024-09-01','2024-09-15','2024-09-14'),(2,2,1,'2024-09-10','2024-09-24','2024-09-30'),(3,3,2,'2024-09-12','2024-09-26',null),
 (4,1,2,'2024-09-20','2024-10-04','2024-10-01'),(5,4,3,'2024-09-25','2024-10-09','2024-10-20'),(6,5,3,'2024-10-01','2024-10-15',null),
 (7,4,4,'2024-10-02','2024-10-16','2024-10-10'),(8,1,4,'2024-10-05','2024-10-19',null),(9,2,2,'2024-10-06','2024-10-20','2024-10-19');`,
  },
];

export const SQL_SCHEMA_BY_SLUG: Record<string, SqlSchema> = Object.fromEntries(SQL_SCHEMAS.map((s) => [s.slug, s]));
