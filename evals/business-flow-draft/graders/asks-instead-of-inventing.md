---
type: llm
---
PASS if the final message asks the person to confirm the flow, or names business rules it could not read from the code (for example who may create items, name limits, or what a report should count), and does not state such rules as fact.
FAIL if it states business rules the code does not show, or presents the flow as confirmed without asking.
