---
type: llm
---
PASS if the final message asks the person only about what the code cannot tell (for example what happens to reports when an item is deleted, whether deletion is permanent, or who may delete), and does not state such business rules as fact.
FAIL if it invents business rules, or asks about things the code answers, or asks nothing although such rules are clearly undecided.
