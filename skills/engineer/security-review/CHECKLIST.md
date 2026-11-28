# Security review checklist

Grep hints for step 3 of the security-review skill. They find candidates. A hit is not a finding until it is traced and verified.

## SQL and other queries

- Node: a template literal or `+` inside `.prepare(`, `.query(`, `.exec(`, `.raw(`. Safe form: `?` or `$1` with values passed separately.
- Python: an f-string, `%`, or `.format` inside `.execute(`. Safe form: `execute(sql, params)`.
- Java and C#: `Statement` with a joined string, string-built `SqlCommand`. Safe form: `PreparedStatement`, `SqlParameter`.
- Go: `fmt.Sprintf` passed to `db.Query`. Safe form: `db.Query(sql, args...)`.
- A column or table name taken from input cannot be a bound parameter. It needs an allow-list.

## Shell and process

- Node: `exec(`, `execSync(`, `spawn(` with `shell: true`. Safe form: `execFile` with an argument array.
- Python: `os.system`, `subprocess` with `shell=True`. Safe form: an argument list.
- Any language: input starting with `-` that becomes an option.

## Paths, redirects, templates

- Path: input joined into a path with no check that the resolved path stays inside the intended folder (`..`, absolute paths, encoded `%2e%2e`).
- Redirect: `redirect(` or a `Location` header built from input. Safe form: an allow-list of hosts or relative paths only.
- Template and HTML: `innerHTML`, `dangerouslySetInnerHTML`, `|safe`, string-built HTML, server-side templates built from input.

## Access control

- A route added with no auth middleware, when the routes beside it have one.
- An id from the path or body used to load a record with no check that the record belongs to the caller.
- A role check that runs after the action, or that tests a field the caller can set.

## Secrets and personal data

- Literals that look like keys: long random strings, `AKIA`, `ghp_`, `sk-`, `-----BEGIN`, `password =`, `secret`, `token` in config and fixtures.
- Logging of whole request bodies, headers (`Authorization`, `Cookie`), email, phone, national id.
- A response that returns a whole database row where the caller needs two fields.

## Deserialization and crypto

- `pickle.load`, `yaml.load` without a safe loader, `eval`, `Function(`, `unserialize`, `ObjectInputStream`, `BinaryFormatter`.
- `md5`, `sha1`, `DES`, `ECB`, a fixed IV or key in code, `Math.random` or `random.random` for a token or id. Safe forms: `crypto.randomBytes`, `secrets`, a password hash such as argon2, scrypt, or bcrypt.

## Dependencies

- A new package in `package.json`, `requirements.txt`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `pom.xml`, or a lockfile.
- A package with a name close to a popular one, or a version pinned to a git URL or a local path.
- Say: check with the ecosystem's audit tool (`npm audit`, `pip-audit`, `cargo audit`). Do not claim a CVE from memory.
