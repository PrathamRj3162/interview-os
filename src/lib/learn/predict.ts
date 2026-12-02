/**
 * Predict-the-output snippets, written for Interview OS (classic traps interviewers ask about). Every expected output
 * is verified by actually running the snippet (scripts/predict-verify.mts locally; tests/predict.test.ts in CI).
 */
import { contentId, type ContentMeta, type ContentStatus } from "@/lib/content/types";

export type PredictLang = "java" | "javascript" | "python" | "cpp";
export type PredictItem = { id: string; lang: PredictLang; title: string; code: string; output: string; why: string; version?: number; status?: ContentStatus };
const P = (lang: PredictLang, n: number, title: string, code: string, output: string, why: string): PredictItem => ({ id: `${lang}-${n}`, lang, title, code: code.trim(), output, why });

export const PREDICT: PredictItem[] = [
  // ── Java (each snippet is the body of main; System.out is available) ──
  P("java", 1, "String pool and ==", `String a = "hi"; String b = "hi"; String c = new String("hi");
System.out.println(a == b);
System.out.println(a == c);
System.out.println(a.equals(c));`, "true\nfalse\ntrue", "Literals are interned, so a and b are the same object; new String makes a separate object; equals compares contents."),
  P("java", 2, "Integer cache", `Integer x = 127, y = 127, p = 128, q = 128;
System.out.println(x == y);
System.out.println(p == q);
System.out.println(p.equals(q));`, "true\nfalse\ntrue", "Autoboxing caches Integer values from -128 to 127; outside that range == compares different objects."),
  P("java", 3, "Integer division and casts", `int a = 7, b = 2;
System.out.println(a / b);
System.out.println(a / (double) b);
System.out.println(a % b);`, "3\n3.5\n1", "int / int truncates; casting one operand makes it floating-point division."),
  P("java", 4, "Overflow", `int big = Integer.MAX_VALUE;
System.out.println(big + 1);
long ok = big + 1L;
System.out.println(ok);`, "-2147483648\n2147483648", "int arithmetic wraps around; promoting to long first avoids overflow."),
  P("java", 5, "Post vs pre increment", `int i = 5;
int a = i++;
int b = ++i;
System.out.println(a + " " + b + " " + i);`, "5 7 7", "i++ yields the old value then increments; ++i increments first."),
  P("java", 6, "finally and return", `System.out.println(f());
}
static int f() {
  try { return 1; } finally { System.out.println("finally"); }`, "finally\n1", "finally runs before the method actually returns, so its print appears first."),
  P("java", 7, "char arithmetic", `char c = 'a';
System.out.println(c + 1);
System.out.println((char) (c + 1));
System.out.println("" + c + 1);`, "98\nb\na1", "char + int is int arithmetic; casting back gives a char; string concatenation is left to right."),
  P("java", 8, "String concatenation order", `System.out.println(1 + 2 + "3");
System.out.println("1" + 2 + 3);`, "33\n123", "Evaluation is left to right: numbers add until a String appears, then everything concatenates."),
  P("java", 9, "Strings are immutable", `String s = "java";
s.toUpperCase();
System.out.println(s);
s = s.toUpperCase();
System.out.println(s);`, "java\nJAVA", "String methods return new strings; the original is unchanged unless you reassign."),
  P("java", 10, "Static vs instance initialisation", `new Box(); new Box();
}
static class Box {
  static { System.out.println("static"); }
  { System.out.println("instance"); }
  Box() { System.out.println("ctor"); }`, "static\ninstance\nctor\ninstance\nctor", "The static block runs once when the class loads; instance initialisers run before the constructor for every object."),
  P("java", 11, "Overloading picks at compile time", `Object o = "text";
print(o);
print("text");
}
static void print(Object o) { System.out.println("object"); }
static void print(String s) { System.out.println("string"); }
static void noop() {`, "object\nstring", "Overloads are chosen from the static (declared) type, not the runtime type."),
  P("java", 12, "Overriding is dynamic", `Animal a = new Dog();
a.speak();
}
static class Animal { void speak() { System.out.println("..."); } }
static class Dog extends Animal { @Override void speak() { System.out.println("woof"); } }
static void noop() {`, "woof", "Overridden methods dispatch on the runtime type."),
  P("java", 13, "Pass-by-value of references", `StringBuilder sb = new StringBuilder("a");
change(sb);
System.out.println(sb);
}
static void change(StringBuilder x) { x.append("b"); x = new StringBuilder("z"); x.append("c"); }
static void noop() {`, "ab", "Java passes references by value: mutating the object is visible, reassigning the parameter isn't."),
  P("java", 14, "HashSet and equals", `java.util.Set<String> s = new java.util.HashSet<>();
s.add("a"); s.add(new String("a")); s.add("b");
System.out.println(s.size());`, "2", "HashSet uses equals/hashCode, so the two \"a\" strings are the same element."),
  P("java", 15, "List remove(int) vs remove(Object)", `java.util.List<Integer> l = new java.util.ArrayList<>(java.util.List.of(10, 20, 30));
l.remove(1);
System.out.println(l);
l.remove(Integer.valueOf(10));
System.out.println(l);`, "[10, 30]\n[30]", "remove(int) removes by index; remove(Object) removes by value."),
  P("java", 16, "Short-circuit evaluation", `int[] n = {0};
boolean r = false && (n[0]++ > 0);
boolean s = false & (n[0]++ > 0);
System.out.println(n[0]);`, "1", "&& skips the right side when the left is false; & always evaluates both."),
  P("java", 17, "Ternary numeric promotion", `Object o = true ? 1 : "x";
System.out.println(o);
Object p = true ? 1 : 2.0;
System.out.println(p);`, "1\n1.0", "When both branches are numeric, the result is promoted to the wider type (double)."),
  P("java", 18, "Floating point", `System.out.println(0.1 + 0.2 == 0.3);
System.out.println(Math.abs(0.1 + 0.2 - 0.3) < 1e-9);`, "false\ntrue", "Binary floating point can't represent 0.1 exactly; compare with a tolerance."),
  P("java", 19, "switch fall-through", `int x = 2;
switch (x) { case 1: System.out.println("one"); case 2: System.out.println("two"); case 3: System.out.println("three"); break; default: System.out.println("other"); }`, "two\nthree", "Without break, a classic switch falls through to the next case."),
  P("java", 20, "Static field shared", `Counter a = new Counter(); Counter b = new Counter();
a.inc(); b.inc(); b.inc();
System.out.println(Counter.count);
}
static class Counter { static int count = 0; void inc() { count++; } }
static void noop() {`, "3", "Static fields belong to the class, so all instances share one count."),
  P("java", 21, "Arrays.asList is fixed-size", `java.util.List<String> l = java.util.Arrays.asList("a", "b");
try { l.add("c"); } catch (UnsupportedOperationException e) { System.out.println("cannot add"); }
l.set(0, "z");
System.out.println(l);`, "cannot add\n[z, b]", "Arrays.asList is backed by the array: you can set elements but not change its size."),
  P("java", 22, "Exception in finally order", `try { throw new RuntimeException("x"); }
catch (RuntimeException e) { System.out.println("catch " + e.getMessage()); }
finally { System.out.println("finally"); }
System.out.println("after");`, "catch x\nfinally\nafter", "catch handles it, finally always runs, then execution continues."),
  P("java", 23, "StringBuilder reverse", `System.out.println(new StringBuilder("level").reverse().toString().equals("level"));
System.out.println(new StringBuilder("java").reverse());`, "true\navaj", "StringBuilder.reverse reverses in place and returns the builder."),
  P("java", 24, "Character and int in a map", `java.util.Map<Character, Integer> m = new java.util.TreeMap<>();
for (char ch : "banana".toCharArray()) m.merge(ch, 1, Integer::sum);
System.out.println(m);`, "{a=3, b=1, n=2}", "merge counts occurrences; TreeMap keeps keys sorted."),
  P("java", 25, "Integer.parseInt and valueOf", `System.out.println(Integer.parseInt("042") + 1);
System.out.println(String.valueOf(4) + 2);
System.out.println(Integer.toBinaryString(10));`, "43\n42\n1010", "Leading zeros parse fine; valueOf gives a String, so + concatenates; toBinaryString shows base 2."),

  // ── JavaScript ──
  P("javascript", 1, "var in a loop with callbacks", `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i));`, "3\n3\n3", "var is function-scoped; all callbacks see the final i."),
  P("javascript", 2, "let in a loop", `for (let i = 0; i < 3; i++) setTimeout(() => console.log(i));`, "0\n1\n2", "let creates a new binding per iteration."),
  P("javascript", 3, "Microtasks before macrotasks", `console.log("a");
setTimeout(() => console.log("b"));
Promise.resolve().then(() => console.log("c"));
console.log("d");`, "a\nd\nc\nb", "Synchronous code first, then microtasks (promises), then macrotasks (timers)."),
  P("javascript", 4, "Hoisting with var", `console.log(x);
var x = 5;
console.log(x);`, "undefined\n5", "var declarations are hoisted and initialised to undefined."),
  P("javascript", 5, "Function declarations are hoisted", `console.log(add(2, 3));
function add(a, b) { return a + b; }`, "5", "Function declarations are available before their line."),
  P("javascript", 6, "typeof quirks", `console.log(typeof null);
console.log(typeof []);
console.log(typeof function () {});
console.log(Array.isArray([]));`, "object\nobject\nfunction\ntrue", "typeof null is 'object' (historical); arrays are objects; use Array.isArray."),
  P("javascript", 7, "== coercion", `console.log(0 == "");
console.log(0 === "");
console.log(null == undefined);
console.log(null === undefined);`, "true\nfalse\ntrue\nfalse", "== converts types; === doesn't."),
  P("javascript", 8, "NaN", `console.log(NaN === NaN);
console.log(Number.isNaN(NaN));
console.log([NaN].includes(NaN));`, "false\ntrue\ntrue", "NaN isn't equal to itself, but Number.isNaN and includes (SameValueZero) handle it."),
  P("javascript", 9, "Default sort is lexicographic", `console.log([10, 9, 1, 100].sort());
console.log([10, 9, 1, 100].sort((a, b) => a - b));`, "[ 1, 10, 100, 9 ]\n[ 1, 9, 10, 100 ]", "sort() compares strings by default; pass a comparator for numbers."),
  P("javascript", 10, "Floating point", `console.log(0.1 + 0.2);
console.log((0.1 + 0.2).toFixed(2));`, "0.30000000000000004\n0.30", "IEEE 754 doubles can't represent 0.1 exactly."),
  P("javascript", 11, "Objects compare by reference", `console.log({} === {});
const a = { x: 1 }; const b = a;
b.x = 2;
console.log(a.x);`, "false\n2", "Each object literal is a new object; b and a point to the same one."),
  P("javascript", 12, "this in a detached method", `"use strict";
const obj = { name: "obj", get() { return this ? this.name : "undefined this"; } };
const g = obj.get;
console.log(obj.get());
console.log(g());`, "obj\nundefined this", "this depends on the call: obj.get() binds obj; a plain call has undefined this in strict mode."),
  P("javascript", 13, "Arrow functions and this", `const obj = { n: 1, later() { return [1, 2].map(() => this.n); } };
console.log(obj.later());`, "[ 1, 1 ]", "Arrow functions use the enclosing this (obj)."),
  P("javascript", 14, "Closures keep state", `function counter() { let n = 0; return () => ++n; }
const c = counter();
c(); c();
console.log(c());`, "3", "The returned function keeps n alive between calls."),
  P("javascript", 15, "let and the temporal dead zone", `try { console.log(y); let y = 1; } catch (e) { console.log(e.name); }`, "ReferenceError", "let is hoisted but can't be used before its declaration."),
  P("javascript", 16, "String + number", `console.log("5" + 3);
console.log("5" - 3);
console.log("5" * "2");`, "53\n2\n10", "+ with a string concatenates; - and * convert to numbers."),
  P("javascript", 17, "Spread copies are shallow", `const a = { inner: { v: 1 } };
const b = { ...a };
b.inner.v = 2;
console.log(a.inner.v);`, "2", "Spread copies top-level properties; nested objects are shared."),
  P("javascript", 18, "Array length tricks", `const arr = [1, 2, 3];
arr.length = 1;
console.log(arr);
arr[3] = 4;
console.log(arr.length);`, "[ 1 ]\n4", "Setting length truncates; assigning past the end grows the array."),
  P("javascript", 19, "async functions return promises", `async function f() { return 1; }
console.log(f() instanceof Promise);
f().then((v) => console.log(v));
console.log("end");`, "true\nend\n1", "async functions always return a promise; then callbacks run as microtasks after the sync code."),
  P("javascript", 20, "await ordering", `(async () => {
  console.log(1);
  await null;
  console.log(3);
})();
console.log(2);`, "1\n2\n3", "await yields to the caller; the rest of the async function resumes as a microtask."),
  P("javascript", 21, "Truthy and falsy", `console.log(Boolean([]), Boolean(""), Boolean("0"), Boolean(0));`, "true false true false", "Empty arrays and non-empty strings like '0' are truthy; '' and 0 are falsy."),
  P("javascript", 22, "parseInt edge cases", `console.log(parseInt("08"));
console.log(parseInt("12px"));
console.log(Number("12px"));`, "8\n12\nNaN", "parseInt stops at the first non-digit; Number requires the whole string to be numeric."),
  P("javascript", 23, "map with parseInt", `console.log(["1", "2", "3"].map(parseInt));`, "[ 1, NaN, NaN ]", "map passes (value, index): parseInt('2', 1) and parseInt('3', 2) are NaN."),
  P("javascript", 24, "Optional chaining and nullish", `const u = { profile: null };
console.log(u.profile?.name);
console.log(0 || "default");
console.log(0 ?? "default");`, "undefined\ndefault\n0", "?. stops at null/undefined; || treats 0 as falsy, ?? only replaces null/undefined."),
  P("javascript", 25, "Prototype lookup", `class A { hi() { return "A"; } }
class B extends A {}
const b = new B();
console.log(b.hi());
console.log(Object.getPrototypeOf(B.prototype) === A.prototype);`, "A\ntrue", "B's prototype links to A's prototype, so hi is found up the chain."),

  // ── Python ──
  P("python", 1, "Mutable default argument", `def add(x, items=[]):
    items.append(x)
    return items
print(add(1))
print(add(2))`, "[1]\n[1, 2]", "The default list is created once and shared across calls."),
  P("python", 2, "Late-binding closures", `fs = [lambda: i for i in range(3)]
print([f() for f in fs])`, "[2, 2, 2]", "Closures look up i when called, after the loop finished."),
  P("python", 3, "List multiplication aliasing", `grid = [[0] * 2] * 2
grid[0][0] = 1
print(grid)`, "[[1, 0], [1, 0]]", "The outer * copies references to the same inner list."),
  P("python", 4, "is vs ==", `a = [1, 2]
b = [1, 2]
print(a == b)
print(a is b)`, "True\nFalse", "== compares values; is compares identity."),
  P("python", 5, "Integer division and modulo", `print(7 // 2, -7 // 2)
print(7 % 3, -7 % 3)`, "3 -4\n1 2", "// floors towards negative infinity; % takes the sign of the divisor."),
  P("python", 6, "Chained comparisons", `x = 5
print(1 < x < 10)
print(1 < x > 3)`, "True\nTrue", "a < b < c means a < b and b < c."),
  P("python", 7, "Slicing", `s = "interview"
print(s[::-1])
print(s[2:5])
print(s[-3:])`, "weivretni\nter\niew", "Slices are [start:stop:step]; negative indices count from the end."),
  P("python", 8, "Strings are immutable", `s = "abc"
t = s.upper()
print(s, t)`, "abc ABC", "String methods return new strings."),
  P("python", 9, "Generators are single-use", `g = (x * x for x in range(3))
print(sum(g))
print(sum(g))`, "5\n0", "A generator is exhausted after one pass."),
  P("python", 10, "Dict keeps insertion order", `d = {"b": 1, "a": 2}
d["c"] = 3
print(list(d))`, "['b', 'a', 'c']", "Since Python 3.7 dicts preserve insertion order."),
  P("python", 11, "Shallow copy", `import copy
a = [[1], [2]]
b = a.copy()
c = copy.deepcopy(a)
a[0].append(9)
print(b, c)`, "[[1, 9], [2]] [[1], [2]]", "copy() shares nested lists; deepcopy copies them."),
  P("python", 12, "Tuple with one element", `print(type((1)))
print(type((1,)))`, "<class 'int'>\n<class 'tuple'>", "Parentheses alone don't make a tuple; the comma does."),
  P("python", 13, "Variable scope and global", `x = 1
def f():
    x = 2
    return x
print(f(), x)`, "2 1", "Assignment inside a function creates a local variable."),
  P("python", 14, "UnboundLocalError", `x = 1
def f():
    try:
        print(x)
        x = 2
    except UnboundLocalError:
        print("unbound")
f()`, "unbound", "Because x is assigned in f, it's local throughout f, so reading it first fails."),
  P("python", 15, "Truthiness", `print(bool([]), bool([0]), bool(""), bool("False"), bool(0.0))`, "False True False True False", "Empty containers and zero are falsy; any non-empty string is truthy."),
  P("python", 16, "Sorting with key", `words = ["pear", "fig", "banana"]
print(sorted(words, key=len))
print(sorted(words, key=len, reverse=True))`, "['fig', 'pear', 'banana']\n['banana', 'pear', 'fig']", "sorted is stable and takes a key function."),
  P("python", 17, "enumerate and zip", `for i, (a, b) in enumerate(zip("ab", [1, 2]), start=1):
    print(i, a, b)`, "1 a 1\n2 b 2", "zip pairs items; enumerate adds a counter."),
  P("python", 18, "Default dict", `from collections import defaultdict
d = defaultdict(list)
d["x"].append(1)
print(dict(d), d["y"])`, "{'x': [1]} []", "Missing keys are created with the default factory on access."),
  P("python", 19, "Counter most_common", `from collections import Counter
print(Counter("mississippi").most_common(2))`, "[('i', 4), ('s', 4)]", "most_common sorts by count; ties keep first-seen order."),
  P("python", 20, "Exceptions and finally", `def f():
    try:
        return "try"
    finally:
        print("finally")
print(f())`, "finally\ntry", "finally runs before the function returns."),
  P("python", 21, "List comprehension filter", `print([x for x in range(10) if x % 3 == 0])`, "[0, 3, 6, 9]", "The if clause filters items."),
  P("python", 22, "Rounding", `print(round(2.5), round(3.5), round(2.675, 2))`, "2 4 2.67", "round uses banker's rounding, and 2.675 is really 2.67499… in binary."),
  P("python", 23, "String join and split", `parts = "a,b,,c".split(",")
print(parts, len(parts))
print("-".join(parts))`, "['a', 'b', '', 'c'] 4\na-b--c", "split keeps empty strings between consecutive separators."),
  P("python", 24, "Set operations", `a = {1, 2, 3}
b = {3, 4}
print(sorted(a | b), sorted(a & b), sorted(a - b))`, "[1, 2, 3, 4] [3] [1, 2]", "Union, intersection and difference."),
  P("python", 25, "Class vs instance attributes", `class C:
    items = []
    def add(self, x):
        self.items.append(x)
a, b = C(), C()
a.add(1)
print(b.items)`, "[1]", "items is a class attribute shared by all instances."),

  // ── C++ (each snippet is a full program body inside main; <bits/stdc++.h> and using namespace std are available) ──
  P("cpp", 1, "Integer division", `cout << 7 / 2 << " " << 7 / 2.0 << " " << -7 / 2 << "\\n";`, "3 3.5 -3", "int / int truncates toward zero; a double operand gives floating-point division."),
  P("cpp", 2, "References alias", `int x = 1; int& r = x; r = 5;
cout << x << "\\n";`, "5", "A reference is another name for the same object."),
  P("cpp", 3, "Pass by value vs reference", `auto byVal = [](int v) { v = 9; };
auto byRef = [](int& v) { v = 9; };
int a = 1, b = 1; byVal(a); byRef(b);
cout << a << " " << b << "\\n";`, "1 9", "By value copies; by reference modifies the caller's variable."),
  P("cpp", 4, "Virtual dispatch", `struct A { virtual string name() { return "A"; } virtual ~A() = default; };
struct B : A { string name() override { return "B"; } };
A* p = new B(); cout << p->name() << "\\n"; delete p;`, "B", "A virtual call through a base pointer uses the derived override."),
  P("cpp", 5, "Non-virtual hiding", `struct A { string name() { return "A"; } };
struct B : A { string name() { return "B"; } };
B b; A& a = b; cout << a.name() << " " << b.name() << "\\n";`, "A B", "Without virtual, the call is resolved from the static type."),
  P("cpp", 6, "Object slicing", `struct A { virtual string name() { return "A"; } virtual ~A() = default; };
struct B : A { string name() override { return "B"; } };
B b; A a = b; cout << a.name() << "\\n";`, "A", "Copying a B into an A slices off the B part; it's just an A now."),
  P("cpp", 7, "Constructor and destructor order", `struct T { string n; T(string s) : n(s) { cout << "+" << n << " "; } ~T() { cout << "-" << n << " "; } };
{ T a("a"); T b("b"); }
cout << "\\n";`, "+a +b -b -a", "Objects are destroyed in reverse order of construction."),
  P("cpp", 8, "Static local variable", `auto next = []() { static int n = 0; return ++n; };
next(); next(); cout << next() << "\\n";`, "3", "A static local is initialised once and keeps its value between calls."),
  P("cpp", 9, "vector push_back and size", `vector<int> v; v.reserve(10);
v.push_back(1); v.push_back(2);
cout << v.size() << " " << (v.capacity() >= 10) << "\\n";`, "2 1", "reserve sets capacity, not size."),
  P("cpp", 10, "map is ordered", `map<string, int> m{{"pear", 1}, {"apple", 2}, {"fig", 3}};
for (auto& [k, v] : m) cout << k << " ";
cout << "\\n";`, "apple fig pear", "std::map keeps keys sorted."),
  P("cpp", 11, "operator[] inserts", `map<string, int> m;
cout << m.size() << " ";
int x = m["missing"];
cout << x << " " << m.size() << "\\n";`, "0 0 1", "operator[] default-inserts a missing key; use find or count to check."),
  P("cpp", 12, "Unsigned wrap-around", `unsigned int u = 0; u = u - 1;
cout << (u == UINT_MAX) << "\\n";`, "1", "Unsigned arithmetic wraps around modulo 2^N."),
  P("cpp", 13, "size() is unsigned", `vector<int> v;
cout << (v.size() - 1 > 0) << "\\n";`, "1", "size() is unsigned, so 0 - 1 wraps to a huge number — a classic loop bug."),
  P("cpp", 14, "const reference to temporary", `const string& s = string("tmp");
cout << s.size() << "\\n";`, "3", "Binding a temporary to a const reference extends its lifetime."),
  P("cpp", 15, "Integer overflow promotion", `int a = 50000, b = 50000;
long long ok = 1LL * a * b;
cout << ok << "\\n";`, "2500000000", "Promote to long long before multiplying, or the int multiplication overflows."),
  P("cpp", 16, "Pre vs post increment", `int i = 5; int a = i++; int b = ++i;
cout << a << " " << b << " " << i << "\\n";`, "5 7 7", "i++ yields the old value; ++i increments first."),
  P("cpp", 17, "unique_ptr move", `auto p = make_unique<int>(42);
auto q = std::move(p);
cout << (p == nullptr) << " " << *q << "\\n";`, "1 42", "Moving a unique_ptr transfers ownership and leaves the source null."),
  P("cpp", 18, "shared_ptr use_count", `auto a = make_shared<int>(1);
{ auto b = a; cout << a.use_count() << " "; }
cout << a.use_count() << "\\n";`, "2 1", "use_count drops when the copy goes out of scope."),
  P("cpp", 19, "String concatenation", `string s = "ab"; s += 'c'; s = s + "d";
cout << s << " " << s.substr(1, 2) << "\\n";`, "abcd bc", "+= appends a char; substr(pos, len) takes len characters starting at pos."),
  P("cpp", 20, "char arithmetic", `char c = 'a'; cout << c + 1 << " " << char(c + 1) << "\\n";`, "98 b", "char + int is int; cast back to print a character."),
  P("cpp", 21, "Default argument", `auto f = [](int x, int y = 10) { return x + y; };
cout << f(1) << " " << f(1, 2) << "\\n";`, "11 3", "Default arguments fill in missing trailing parameters."),
  P("cpp", 22, "Overloading", `struct S { static string f(int) { return "int"; } static string f(double) { return "double"; } };
cout << S::f(1) << " " << S::f(1.0) << " " << S::f('a') << "\\n";`, "int double int", "char promotes to int, which is the best match."),
  P("cpp", 23, "set removes duplicates", `set<int> s{3, 1, 3, 2, 1};
for (int x : s) cout << x;
cout << " " << s.size() << "\\n";`, "123 3", "std::set stores unique keys in sorted order."),
  P("cpp", 24, "priority_queue is a max-heap", `priority_queue<int> pq; for (int x : {3, 9, 1}) pq.push(x);
cout << pq.top() << "\\n";`, "9", "By default priority_queue gives the largest element; use greater<int> for a min-heap."),
  P("cpp", 25, "Short-circuit", `int n = 0;
bool r = false && (++n > 0);
cout << n << " " << r << "\\n";`, "0 0", "&& doesn't evaluate the right side when the left is false."),
];

export const PREDICT_BY_ID: Record<string, PredictItem> = Object.fromEntries(PREDICT.map((p) => [p.id, p]));
export const predictMeta = (p: PredictItem): ContentMeta => ({ id: contentId("predict-output", p.id), version: p.version ?? 1, type: "predict-output", tags: [p.lang], status: p.status ?? "draft" });

/** Full runnable programs for verification. */
export function predictProgram(p: PredictItem, cls = "Main"): string {
  switch (p.lang) {
    case "java": return `public class ${cls} {\npublic static void main(String[] args) {\n${p.code}\n}\n}\n`;
    case "cpp": return `#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n${p.code}\nreturn 0;\n}\n`;
    default: return p.code + "\n";
  }
}

export const normPredict = (s: string) => s.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").trim();
