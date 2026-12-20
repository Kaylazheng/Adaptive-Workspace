// Behavioural checks for the simulator (no test framework needed).
#include <cmath>
#include <iostream>
#include <sstream>

#include "workspace.hpp"

static int failures = 0;
#define CHECK(cond)                                                                 \
    do {                                                                            \
        if (!(cond)) {                                                              \
            std::cerr << "FAILED: " #cond " (line " << __LINE__ << ")\n";            \
            failures++;                                                             \
        }                                                                           \
    } while (0)

using aw::Workspace;

int main() {
    {   // a fresh item is at full strength, and strength only goes down while unused
        Workspace w;
        int a = w.add("a", "note", 0.5);
        CHECK(std::abs(w.strength(w.get(a)) - 1.0) < 1e-12);
        w.advance(5);
        double s5 = w.strength(w.get(a));
        w.advance(5);
        CHECK(w.strength(w.get(a)) < s5);
    }
    {   // higher priority decays more slowly
        Workspace w;
        int low = w.add("low", "page", 0.1), high = w.add("high", "page", 0.9);
        w.advance(24);
        CHECK(w.strength(w.get(high)) > w.strength(w.get(low)));
    }
    {   // more visits decay more slowly
        Workspace w;
        int once = w.add("once", "page", 0.5), often = w.add("often", "page", 0.5);
        for (int i = 0; i < 5; i++) w.access(often);
        w.advance(24);
        CHECK(w.strength(w.get(often)) > w.strength(w.get(once)));
    }
    {   // recommendations change nothing until approved; pinned items are never recommended
        Workspace w;
        int old = w.add("old", "page", 0.2), pinned = w.add("pinned", "pdf", 0.2, true);
        w.advance(100);
        auto recs = w.recommendations();
        CHECK(recs.size() == 1 && recs[0].id == old);
        CHECK(!w.get(old).archived);
        CHECK(w.approve() == 1);
        CHECK(w.get(old).archived && !w.get(pinned).archived);
    }
    {   // archiving is reversible and restoring resets strength
        Workspace w;
        int a = w.add("a", "page", 0.2);
        w.advance(100);
        w.approve();
        w.restore(a);
        CHECK(!w.get(a).archived);
        CHECK(std::abs(w.strength(w.get(a)) - 1.0) < 1e-12);
    }
    {   // save / load round trip, including titles with spaces and quotes
        Workspace w;
        w.add("Lecture \"14\" notes", "note", 0.7, true);
        w.add("Old article", "page", 0.3);
        w.advance(30);
        w.approve();
        std::stringstream buf;
        w.save(buf);
        Workspace r = Workspace::load(buf);
        CHECK(r.items().size() == 2);
        CHECK(r.get(1).title == "Lecture \"14\" notes" && r.get(1).pinned);
        CHECK(r.get(2).archived == w.get(2).archived);
        CHECK(std::abs(r.now() - 30) < 1e-9);
    }
    {   // a broken session file is rejected
        std::stringstream bad("NOT_A_SESSION 1 2 3");
        bool threw = false;
        try { Workspace::load(bad); } catch (const std::exception&) { threw = true; }
        CHECK(threw);
    }
    {   // synthetic evaluation: inactive pages archived, references in use kept
        auto e = aw::evaluate();
        CHECK(e.baseline_visible == 20);
        CHECK(e.adaptive_visible == 10);
        CHECK(e.false_archives == 0);
    }
    if (failures == 0) std::cout << "All behavioral checks passed.\n";
    return failures == 0 ? 0 : 1;
}
