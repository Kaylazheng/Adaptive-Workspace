// Adaptive Workspace simulator: priority-adjusted memory decay for open items.
//
// Every item (a note, page or PDF) has an "activation strength" in (0, 1] that
// decays exponentially with time since it was last used:
//
//     strength = exp(-hours_since_access / tau)
//     tau      = base_hours * (1 + 3 * priority) * (1 + 0.5 * ln(visits))
//
// Higher priority and more visits make an item fade more slowly. Items whose
// strength drops below a threshold are *recommended* for archiving, but nothing
// is archived until the user approves. Pinned items are never recommended, and
// archiving never deletes anything: archived items can always be restored.
#pragma once

#include <algorithm>
#include <cmath>
#include <iomanip>
#include <istream>
#include <ostream>
#include <stdexcept>
#include <string>
#include <vector>

namespace aw {

struct Item {
    int id = 0;
    std::string title;
    std::string kind;         // e.g. "note", "page", "pdf"
    double priority = 0.5;    // 0 (low) .. 1 (high)
    bool pinned = false;
    bool archived = false;
    double last_access = 0;   // virtual hours
    int visits = 1;
};

struct Recommendation {
    int id;
    double strength;
    std::string reason;
};

class Workspace {
public:
    double base_hours = 6.0;   // decay time scale for a normal-priority, once-visited item
    double threshold = 0.05;   // below this strength, recommend archiving

    int add(const std::string& title, const std::string& kind, double priority, bool pinned = false) {
        if (priority < 0 || priority > 1) throw std::invalid_argument("priority must be between 0 and 1");
        Item it;
        it.id = next_id_++;
        it.title = title;
        it.kind = kind;
        it.priority = priority;
        it.pinned = pinned;
        it.last_access = now_;
        items_.push_back(it);
        return it.id;
    }

    void access(int id) {
        Item& it = get(id);
        if (it.archived) throw std::runtime_error("item is archived; restore it first");
        it.last_access = now_;
        it.visits++;
    }

    void advance(double hours) {
        if (hours < 0) throw std::invalid_argument("time only moves forward");
        now_ += hours;
    }

    double tau(const Item& it) const {
        return base_hours * (1.0 + 3.0 * it.priority) * (1.0 + 0.5 * std::log(static_cast<double>(it.visits)));
    }

    double strength(const Item& it) const {
        return std::exp(-(now_ - it.last_access) / tau(it));
    }

    // Suggestions only: nothing changes until approve().
    std::vector<Recommendation> recommendations() const {
        std::vector<Recommendation> out;
        for (const Item& it : items_) {
            if (it.archived || it.pinned) continue;
            double s = strength(it);
            if (s < threshold)
                out.push_back({it.id, s, "Activation after priority-adjusted exponential decay; action requires approval"});
        }
        return out;
    }

    // The user approves the current recommendations. Returns how many items were archived.
    int approve() {
        int n = 0;
        for (const Recommendation& r : recommendations()) {
            get(r.id).archived = true;
            n++;
        }
        return n;
    }

    // Archiving is reversible: restoring treats the item as freshly used.
    void restore(int id) {
        Item& it = get(id);
        if (!it.archived) throw std::runtime_error("item is not archived");
        it.archived = false;
        it.last_access = now_;
        it.visits++;
    }

    int visible_count() const {
        return static_cast<int>(std::count_if(items_.begin(), items_.end(), [](const Item& i) { return !i.archived; }));
    }

    const std::vector<Item>& items() const { return items_; }
    double now() const { return now_; }

    const Item& get(int id) const {
        for (const Item& it : items_) if (it.id == id) return it;
        throw std::out_of_range("no item with id " + std::to_string(id));
    }
    Item& get(int id) { return const_cast<Item&>(static_cast<const Workspace&>(*this).get(id)); }

    // Plain-text session format: header line, then one line per item.
    void save(std::ostream& out) const {
        out << "ADAPTIVE_V1 " << std::setprecision(17) << now_ << ' ' << items_.size() << ' ' << next_id_ << '\n';
        for (const Item& it : items_)
            out << it.id << ' ' << std::quoted(it.title) << ' ' << std::quoted(it.kind) << ' ' << it.priority << ' '
                << it.pinned << ' ' << it.archived << ' ' << it.last_access << ' ' << it.visits << '\n';
    }

    static Workspace load(std::istream& in) {
        std::string magic;
        size_t count = 0;
        Workspace w;
        if (!(in >> magic >> w.now_ >> count >> w.next_id_) || magic != "ADAPTIVE_V1")
            throw std::runtime_error("not an ADAPTIVE_V1 session");
        for (size_t i = 0; i < count; i++) {
            Item it;
            if (!(in >> it.id >> std::quoted(it.title) >> std::quoted(it.kind) >> it.priority >> it.pinned >> it.archived
                     >> it.last_access >> it.visits))
                throw std::runtime_error("corrupt session line " + std::to_string(i + 1));
            w.items_.push_back(it);
        }
        return w;
    }

private:
    double now_ = 0;
    int next_id_ = 1;
    std::vector<Item> items_;
};

// Synthetic evaluation: 10 references used every few hours vs. 10 pages opened once.
struct Evaluation {
    int baseline_visible;   // a browser that never archives
    int adaptive_visible;   // after approving the simulator's recommendations
    int false_archives;     // references that were archived even though they were in use
};

inline Evaluation evaluate(double hours = 48, double reuse_every = 4) {
    Workspace w;
    std::vector<int> refs, pages;
    for (int i = 0; i < 10; i++) refs.push_back(w.add("Reference " + std::to_string(i + 1), "pdf", 0.5));
    for (int i = 0; i < 10; i++) pages.push_back(w.add("Page " + std::to_string(i + 1), "page", 0.5));
    for (double t = reuse_every; t <= hours; t += reuse_every) {
        w.advance(reuse_every);
        for (int id : refs) w.access(id);
    }
    int baseline = w.visible_count();
    w.approve();
    int wrong = 0;
    for (int id : refs) wrong += w.get(id).archived;
    return {baseline, w.visible_count(), wrong};
}

}  // namespace aw
