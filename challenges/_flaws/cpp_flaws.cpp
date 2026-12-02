// Planted flaws (C++17). Each flaw must pass the sample and fail an edge case.
#include <bits/stdc++.h>
using namespace std;
int bad = 0;
void report(const string& id, bool cOk, bool looks, vector<int> caught) {
    bool good = cOk && looks && !caught.empty(); bad += !good;
    printf("%s %-18s correct=%d flaw-passes-sample=%d caught-by-edge=%zu\n", good ? "PASS" : "FAIL", id.c_str(), cOk, looks, caught.size());
}
// CPP-SIZE-UNDERFLOW: count adjacent equal pairs; v.size()-1 underflows on an empty vector
long long pairs_ok(const vector<int>& v) { long long c = 0; for (size_t i = 1; i < v.size(); i++) c += v[i] == v[i - 1]; return c; }
long long pairs_bad(const vector<int>& v) { long long c = 0; size_t steps = 0; for (size_t i = 0; i < v.size() - 1 && steps < 1000000; i++, steps++) c += (i + 1 < v.size()) && v[i] == v[i + 1]; return steps >= 1000000 ? -1 : c; }
// CPP-INT-PRODUCT: area = w*h with w,h up to 1e5 overflows int
long long area_ok(int w, int h) { return 1LL * w * h; }
long long area_bad(int w, int h) { int x = w * h; return x; }
// CPP-MAP-INDEX: counting how many queried keys exist; operator[] inserts missing keys
size_t distinct_after_ok(map<int,int> m, vector<int> q) { for (int k : q) (void)m.count(k); return m.size(); }
size_t distinct_after_bad(map<int,int> m, vector<int> q) { for (int k : q) (void)(m[k] > 0); return m.size(); }
int main() {
    report("CPP-SIZE-UNDERFLOW", pairs_ok({1,1,2}) == 1 && pairs_ok({}) == 0, pairs_bad({1,1,2}) == 1, pairs_bad({}) != 0 ? vector<int>{0} : vector<int>{});
    report("CPP-INT-PRODUCT", area_ok(300, 400) == 120000 && area_ok(100000, 100000) == 10000000000LL, area_bad(300, 400) == 120000, area_bad(100000, 100000) != 10000000000LL ? vector<int>{0} : vector<int>{});
    report("CPP-MAP-INDEX", distinct_after_ok({{1,1}}, {1}) == 1 && distinct_after_ok({{1,1}}, {2,3}) == 1, distinct_after_bad({{1,1}}, {1}) == 1, distinct_after_bad({{1,1}}, {2,3}) != 1 ? vector<int>{0} : vector<int>{});
    puts(bad ? "\nPROBLEMS" : "\nALL GOOD"); return bad != 0;
}
