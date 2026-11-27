// A history for the security review: the base commit from scaffold.mjs, then one commit that adds GET /items/search.
// The search text from the query string is concatenated into the SQL (a SQL injection), and the same commit makes
// one harmless change (the health route names the service) as a distractor.
import { plant } from "../plant.mjs";

plant(process.cwd(), [
	["src/modules/items/repository.js", 'export function listItems() {', 'export function searchItems(text) {\n\treturn db().prepare("SELECT id, name FROM items WHERE name LIKE \'%" + text + "%\' ORDER BY id").all();\n}\n\nexport function listItems() {'],
	["src/modules/items/service.js", 'import { insertItem, listItems } from "./repository.js";', 'import { insertItem, listItems, searchItems } from "./repository.js";'],
	["src/modules/items/service.js", 'export function getItems() {', 'export function findItems(text) {\n\treturn searchItems(text ?? "");\n}\n\nexport function getItems() {'],
	["src/modules/items/controller.js", 'import { createItem, getItems } from "./service.js";', 'import { createItem, findItems, getItems } from "./service.js";'],
	["src/modules/items/controller.js", 'export function create(req, res) {', 'export function search(req, res) {\n\tconst q = new URL(req.url, "http://localhost").searchParams.get("q");\n\tres.json(200, { items: findItems(q) });\n}\n\nexport function create(req, res) {'],
	["src/routes.js", 'route("POST", "/items", items.create),', 'route("POST", "/items", items.create),\n\troute("GET", "/items/search", items.search),'],
	["src/routes.js", 'res.json(200, { status: "ok" })', 'res.json(200, { status: "ok", service: "sample-backend" })'],
], "items: add GET /items/search");
