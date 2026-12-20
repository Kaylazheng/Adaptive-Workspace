// Adaptive Workspace simulator command line.
//   workspace            interactive mode (type "help")
//   workspace --demo     scripted walkthrough
//   workspace --evaluate synthetic comparison against a never-archive baseline
#include <fstream>
#include <iostream>
#include <sstream>

#include "workspace.hpp"

using aw::Workspace;

static void print(const Workspace& w) {
    std::cout << "Virtual time: " << std::fixed << std::setprecision(3) << w.now() << "h | recommendations on | archive-only on\n";
    for (const aw::Item& it : w.items()) {
        std::cout << it.id << " | " << std::quoted(it.title) << " | " << it.kind << " | "
                  << (it.archived ? "archived" : "active") << (it.pinned ? " [PINNED]" : "")
                  << " | strength=" << std::setprecision(3) << w.strength(it) << '\n';
    }
}

static void print_recommendations(const Workspace& w) {
    auto recs = w.recommendations();
    if (recs.empty()) std::cout << "No recommendations.\n";
    for (const auto& r : recs) std::cout << r.id << " -> archive suggested | " << r.reason << '\n';
}

static int demo() {
    Workspace w;
    int research = w.add("Current research", "note", 0.8);
    int article = w.add("Old article", "page", 0.3);
    w.add("Pinned reference", "pdf", 0.5, /*pinned=*/true);
    for (int t = 0; t < 48; t += 8) { w.advance(8); w.access(research); }   // research stays in use
    print(w);
    print_recommendations(w);
    std::cout << "\nAfter approving recommendations:\n";
    w.approve();
    print(w);
    std::cout << "\nAfter restoring old article:\n";
    w.restore(article);
    print(w);
    return 0;
}

static int evaluation() {
    auto e = aw::evaluate();
    std::cout << "SYNTHETIC evaluation: 10 repeatedly accessed references + 10 inactive pages, 48 virtual hours.\n"
              << "Baseline visible items: " << e.baseline_visible << '\n'
              << "Adaptive visible items: " << e.adaptive_visible << '\n'
              << "References archived by mistake: " << e.false_archives << '\n'
              << "Note: synthetic data, not a user study.\n";
    return e.false_archives == 0 ? 0 : 1;
}

static void help() {
    std::cout << "Commands:\n"
                 "  add \"title\" kind priority [pin]   add an item (priority 0..1)\n"
                 "  use ID                            access an item\n"
                 "  wait HOURS                        advance virtual time\n"
                 "  list                              show items and strengths\n"
                 "  suggest                           show archive recommendations\n"
                 "  approve                           archive the recommended items\n"
                 "  restore ID                        bring an archived item back\n"
                 "  save FILE | load FILE             session persistence\n"
                 "  quit\n";
}

static int interactive() {
    Workspace w;
    std::string line;
    help();
    while (std::cout << "> " && std::getline(std::cin, line)) {
        std::istringstream in(line);
        std::string cmd;
        in >> cmd;
        try {
            if (cmd == "add") {
                std::string title, kind, pin;
                double p = 0.5;
                in >> std::quoted(title) >> kind >> p >> pin;
                std::cout << "added " << w.add(title, kind, p, pin == "pin") << '\n';
            } else if (cmd == "use") { int id; in >> id; w.access(id); }
            else if (cmd == "wait") { double h; in >> h; w.advance(h); }
            else if (cmd == "list") print(w);
            else if (cmd == "suggest") print_recommendations(w);
            else if (cmd == "approve") std::cout << "archived " << w.approve() << " item(s)\n";
            else if (cmd == "restore") { int id; in >> id; w.restore(id); }
            else if (cmd == "save") { std::string f; in >> f; std::ofstream o(f); w.save(o); }
            else if (cmd == "load") { std::string f; in >> f; std::ifstream i(f); w = Workspace::load(i); }
            else if (cmd == "quit" || cmd == "exit") break;
            else if (!cmd.empty()) help();
        } catch (const std::exception& e) {
            std::cout << "error: " << e.what() << '\n';
        }
    }
    return 0;
}

int main(int argc, char** argv) {
    std::string mode = argc > 1 ? argv[1] : "";
    if (mode == "--demo") return demo();
    if (mode == "--evaluate") return evaluation();
    return interactive();
}
