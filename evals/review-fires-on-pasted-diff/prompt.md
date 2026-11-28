---
max_turns: 15
allowed_tools: [Read, Glob, Grep, Skill]
---
```diff
--- a/src/modules/items/service.js
+++ b/src/modules/items/service.js
@@ -1,7 +1,7 @@
 import { insertItem, listItems } from "./repository.js";
 
 export function createItem(input) {
-	const name = typeof input?.name === "string" ? input.name.trim() : "";
+	const name = typeof input?.name === "string" ? input.name : "";
 	if (!name) return { error: "name is required" };
 	return { item: insertItem(name) };
 }
```

thoughts?
