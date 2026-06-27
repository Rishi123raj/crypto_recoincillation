# Crypto Transaction Reconciliation Engine

A robust, enterprise-grade reconciliation pipeline built in Node.js to accurately ingest, validate, and fuzzy-match cryptocurrency transaction ledgers originating from disparate reporting sources (User logs vs. Exchange exports).

This engine treats data as inherently dirty, safely indexing malformed records for auditing rather than dropping them, and uses highly flexible proximity algorithms to solve the dual-perspective balance problem at scale.

---

## Architectural Overview & Design Thinking

Reconciling multi-source financial ledgers presents several distributed data challenges. This system was designed around three main pillars:

### 1. Zero-Loss Ingest Pipeline (Data Quality)
Data formatting variance (unparseable dates, negative quantities, missing structural values) can corrupt matching metrics. 
* **The Solution:** Our engine treats ingestion and reconciliation as distinct states. Rows failing strict sanitization checks are persistently written to MongoDB with an `isValid: false` flag and annotated with detailed arrays of `errorReasons`. This provides complete auditable tracking for downstream compliance reviews.

### 2. Dual-Perspective Symmetrical Mapping (The Handshake Rule)
A single structural event appears differently depending on the reporting lens. An off-platform movement logged as a `TRANSFER_OUT` by the user is documented as a `TRANSFER_IN` on the exchange ledger.
* **The Solution:** Implemented a non-rigid transactional logic handshaking map to seamlessly bridge directionality variances without complex internal branching.

### 3. Edge-Case Proximity Tuning (Deduplication)
Brute force $O(N^2)$ cross-comparison loops degrade heavily under heavy data volume. Furthermore, matching identical split orders (e.g., automated DCA buys) can trigger multiple matches against the same single counterpart row.
* **The Solution:** The engine extracts highly filtered candidate pools based on compound indexes (Asset, Validity, Source), and utilizes a stateful `Set` to permanently consume matched exchange IDs—guaranteeing strict 1:1 transactional tracking.

---

## Tech Stack & Prerequisites

* **Runtime Environment:** Node.js (v18.x or higher configured for ES Modules)
* **Database Layer:** MongoDB (Local Community Server or Cloud Atlas)
* **Core Libraries:** Express, Mongoose, Fast-CSV, Dotenv

---

## Configuration (.env)

The engine's matching logic adjusts dynamically based on threshold configurations, reading from incoming request bodies or falling back to environment definitions:

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/crypto_reconciliation
TIMESTAMP_TOLERANCE_SECONDS=300
QUANTITY_TOLERANCE_PCT=0.01