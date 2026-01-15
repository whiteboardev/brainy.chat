# Memory Search Enhancements Plan

## Overview

### Goal
Implement advanced memory search patterns based on pgvector best practices document, including:
- Optimized HNSW indexing with tuned parameters
- Hybrid RRF (Reciprocal Rank Fusion) search combining vector + full-text
- Recency decay scoring for time-aware retrieval
- SHA-256 content hashing for efficient duplicate detection
- Importance scoring for memory prioritization

### Reference Document
Source: "pgvector + summarization patterns for AI agent memory"

Key recommendations implemented:
| Pattern | Implementation |
|---------|----------------|
| HNSW with m=16, ef_construction=64 | MSE-002 |
| Hybrid RRF search (70/30 semantic/keyword) | MSE-007 |
| Recency decay (7-day with 0.5 floor) | MSE-008 |
| SHA-256 content_hash dedup | MSE-003 |
| tsvector full-text search | MSE-005 |
| GIN index on metadata | MSE-006 |
| Importance scoring | MSE-004 |
| PostgreSQL memory tuning for 64GB RAM | MSE-001 |

### Current State vs Target State

| Aspect | Current | Target |
|--------|---------|--------|
| HNSW index params | Defaults | m=16, ef_construction=64 |
| shared_buffers | 256MB | 16GB |
| maintenance_work_mem | 128MB | 2GB |
| Duplicate detection | Full content comparison | SHA-256 hash lookup |
| Search method | Vector → keyword fallback | Hybrid RRF fusion |
| Time weighting | None | 7-day recency decay |
| Full-text search | ILIKE pattern matching | tsvector + GIN index |
| Metadata queries | Sequential scan | GIN index |
| Importance scoring | Not available | 0.0-1.0 float column |

---

## Git Flow

### Branch Structure

```
master
  └── dev/memory-search-enhancements
        ├── feature/mse-001-postgresql-performance-tuning
        ├── feature/mse-002-hnsw-index-optimization
        ├── feature/mse-003-content-hash-dedup
        ├── feature/mse-004-importance-scoring
        ├── feature/mse-005-fulltext-search
        ├── feature/mse-006-metadata-index
        ├── feature/mse-007-hybrid-rrf-search
        └── feature/mse-008-recency-decay-scoring
```

### Merge Strategy

1. Create `dev/memory-search-enhancements` from `master`
2. For each feature (sequential order):
   - Create feature branch from dev
   - Implement changes
   - Run test plan with Haiku agent
   - On success: merge feature → dev
   - Delete feature branch
3. After all features complete: merge dev → master
4. Delete dev branch

### Execution Order

Features must be implemented in this order due to dependencies:

```
MSE-001 (postgresql.conf) 
    ↓
MSE-002 (HNSW index) ← requires increased maintenance_work_mem
    ↓
MSE-003 (content_hash)
    ↓
MSE-004 (importance)
    ↓
MSE-005 (fulltext search)
    ↓
MSE-006 (metadata index)
    ↓
MSE-007 (hybrid RRF) ← requires tsv column from MSE-005
    ↓
MSE-008 (recency decay)
```

---

## Features

---

### MSE-001: PostgreSQL Performance Tuning

#### Description
Update PostgreSQL configuration for 64GB RAM system. Increases buffer sizes, work memory, and parallel worker settings for optimal HNSW index performance.

#### Files Changed
| File | Action |
|------|--------|
| `docker/postgres/postgresql.conf` | Modify |

#### Implementation Details

Update `docker/postgres/postgresql.conf` with these values:

```conf
# Connection
listen_addresses = '*'

# Memory (optimized for 64GB RAM)
shared_buffers = 16GB
effective_cache_size = 48GB
maintenance_work_mem = 2GB
work_mem = 256MB

# Checkpoints
checkpoint_completion_target = 0.9
wal_buffers = 64MB
min_wal_size = 1GB
max_wal_size = 4GB

# Performance
random_page_cost = 1.1
effective_io_concurrency = 200
max_connections = 100
default_statistics_target = 100

# Parallel workers
max_parallel_maintenance_workers = 7
max_parallel_workers_per_gather = 4
max_parallel_workers = 8

# pgvector HNSW settings
hnsw.ef_search = 100

# Logging
log_statement = 'mod'
log_duration = off
log_line_prefix = '%t [%p]: '
```

After editing, restart the container:
```bash
docker compose restart postgres
```

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-001

**Prerequisites**
- Docker container `ai_memory_db` is running
- Current branch: `feature/mse-001-postgresql-performance-tuning`

**Test Steps**

Step 1: Verify PostgreSQL is running
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT 1;"
```
Expected: Returns `1` without error

Step 2: Verify shared_buffers
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SHOW shared_buffers;"
```
Expected: `16GB`

Step 3: Verify effective_cache_size
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SHOW effective_cache_size;"
```
Expected: `48GB`

Step 4: Verify maintenance_work_mem
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SHOW maintenance_work_mem;"
```
Expected: `2GB`

Step 5: Verify work_mem
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SHOW work_mem;"
```
Expected: `256MB`

Step 6: Verify max_parallel_maintenance_workers
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SHOW max_parallel_maintenance_workers;"
```
Expected: `7`

Step 7: Verify hnsw.ef_search default
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SHOW hnsw.ef_search;"
```
Expected: `100`

Step 8: Verify existing data preserved
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT COUNT(*) FROM memories;"
```
Expected: `35` (or current count, must be > 0)

**Success Criteria**
- [ ] PostgreSQL accepts connections
- [ ] shared_buffers = 16GB
- [ ] effective_cache_size = 48GB
- [ ] maintenance_work_mem = 2GB
- [ ] work_mem = 256MB
- [ ] max_parallel_maintenance_workers = 7
- [ ] hnsw.ef_search = 100
- [ ] Existing memories preserved (count unchanged)

**If All Tests Pass**
Merge `feature/mse-001-postgresql-performance-tuning` into `dev/memory-search-enhancements`

---

### MSE-002: HNSW Index Optimization

#### Description
Recreate HNSW indexes with optimal parameters (m=16, ef_construction=64) for better recall and query performance.

#### Files Changed
| File | Action |
|------|--------|
| `docker/postgres/migration_004_optimize_hnsw_index.sql` | Create |
| `docker/postgres/migration_004_optimize_hnsw_index.sh` | Create |

#### Implementation Details

**migration_004_optimize_hnsw_index.sql**:
```sql
-- Migration 004: Optimize HNSW indexes
-- m=16: connections per node (higher = better recall, more memory)
-- ef_construction=64: build-time search depth (higher = better recall, slower build)

BEGIN;

-- Recreate memories embedding index with optimal params
DROP INDEX IF EXISTS memories_embedding_idx;
CREATE INDEX memories_embedding_idx ON memories 
  USING hnsw (embedding vector_cosine_ops) 
  WITH (m = 16, ef_construction = 64);

-- Recreate code_chunks embedding index with optimal params
DROP INDEX IF EXISTS code_chunks_embedding_idx;
CREATE INDEX code_chunks_embedding_idx ON code_chunks 
  USING hnsw (embedding vector_cosine_ops) 
  WITH (m = 16, ef_construction = 64)
  WHERE deleted_at IS NULL AND embedding IS NOT NULL;

COMMIT;
```

**migration_004_optimize_hnsw_index.sh**:
```bash
#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="$SCRIPT_DIR/migration_004_optimize_hnsw_index.sql"

echo "Running migration 004: Optimize HNSW indexes..."
docker exec -i -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory < "$SQL_FILE"
echo "Migration 004 complete."
```

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-002

**Prerequisites**
- Docker container `ai_memory_db` is running
- MSE-001 merged (maintenance_work_mem = 2GB)
- Current branch: `feature/mse-002-hnsw-index-optimization`

**Test Steps**

Step 1: Run the migration
```bash
chmod +x docker/postgres/migration_004_optimize_hnsw_index.sh
./docker/postgres/migration_004_optimize_hnsw_index.sh
```
Expected: "Migration 004 complete." without errors

Step 2: Verify memories_embedding_idx exists with correct parameters
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexdef FROM pg_indexes WHERE indexname = 'memories_embedding_idx';"
```
Expected: Contains `WITH (m='16', ef_construction='64')`

Step 3: Verify code_chunks_embedding_idx exists with correct parameters
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexdef FROM pg_indexes WHERE indexname = 'code_chunks_embedding_idx';"
```
Expected: Contains `WITH (m='16', ef_construction='64')` and `WHERE ((deleted_at IS NULL) AND (embedding IS NOT NULL))`

Step 4: Verify indexes are valid
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexname, indexdef FROM pg_indexes WHERE indexname LIKE '%embedding%';"
```
Expected: Both indexes listed

Step 5: Verify existing data preserved
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT COUNT(*) FROM memories;"
```
Expected: Same count as before migration

Step 6: Test vector search still works
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "EXPLAIN (COSTS OFF) SELECT id FROM memories WHERE embedding IS NOT NULL ORDER BY embedding <=> '[0.1,0.2,0.3]'::vector(1536) LIMIT 5;"
```
Expected: Shows `Index Scan using memories_embedding_idx`

**Success Criteria**
- [ ] Migration script runs without errors
- [ ] memories_embedding_idx has m=16, ef_construction=64
- [ ] code_chunks_embedding_idx has m=16, ef_construction=64
- [ ] Both indexes are valid and usable
- [ ] Existing data preserved
- [ ] Vector search uses the new index

**If All Tests Pass**
Merge `feature/mse-002-hnsw-index-optimization` into `dev/memory-search-enhancements`

---

### MSE-003: Content Hash Deduplication

#### Description
Add SHA-256 content hash column for efficient duplicate detection. Faster than full content comparison and enables unique constraint.

#### Files Changed
| File | Action |
|------|--------|
| `docker/postgres/migration_005_add_content_hash.sql` | Create |
| `docker/postgres/migration_005_add_content_hash.sh` | Create |
| `src/domain/model/Memory.ts` | Modify |
| `src/repositories/memory.ts` | Modify |

#### Implementation Details

**migration_005_add_content_hash.sql**:
```sql
-- Migration 005: Add content_hash for efficient duplicate detection
-- SHA-256 hash is faster to compare than full text content

BEGIN;

-- Add content_hash column (nullable initially for backfill)
ALTER TABLE memories ADD COLUMN content_hash VARCHAR(64);

-- Backfill existing records with SHA-256 hash
UPDATE memories SET content_hash = encode(sha256(content::bytea), 'hex')
WHERE content_hash IS NULL;

-- Make column NOT NULL after backfill
ALTER TABLE memories ALTER COLUMN content_hash SET NOT NULL;

-- Create unique index for deduplication (replaces content-based dedup)
CREATE UNIQUE INDEX memories_user_project_hash_idx 
  ON memories (user_id, project_id, content_hash);

-- Drop old less-efficient indexes
DROP INDEX IF EXISTS memories_project_duplicate_idx;
DROP INDEX IF EXISTS memories_duplicate_idx;

COMMIT;
```

**migration_005_add_content_hash.sh**:
```bash
#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="$SCRIPT_DIR/migration_005_add_content_hash.sql"

echo "Running migration 005: Add content_hash column..."
docker exec -i -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory < "$SQL_FILE"
echo "Migration 005 complete."
```

**src/domain/model/Memory.ts** changes:
- Add `contentHash: string` to `InsertMemoryInput` interface
- Add `content_hash` to `DbMemoryRow` interface
- Update mapping functions

**src/repositories/memory.ts** changes:
- Compute SHA-256 hash at start of `insert()` method
- Replace `checkDuplicate()` with hash-based lookup
- Include `content_hash` in INSERT statement
- Remove old `checkDuplicate()` method

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-003

**Prerequisites**
- Docker container `ai_memory_db` is running
- MSE-002 merged
- Current branch: `feature/mse-003-content-hash-dedup`

**Test Steps**

Step 1: Run the migration
```bash
chmod +x docker/postgres/migration_005_add_content_hash.sh
./docker/postgres/migration_005_add_content_hash.sh
```
Expected: "Migration 005 complete." without errors

Step 2: Verify content_hash column exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "\d memories" | grep content_hash
```
Expected: `content_hash | character varying(64) | not null`

Step 3: Verify all existing records have hash
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT COUNT(*) FROM memories WHERE content_hash IS NULL;"
```
Expected: `0`

Step 4: Verify unique index exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexname FROM pg_indexes WHERE indexname = 'memories_user_project_hash_idx';"
```
Expected: `memories_user_project_hash_idx`

Step 5: Verify old duplicate indexes removed
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexname FROM pg_indexes WHERE indexname IN ('memories_project_duplicate_idx', 'memories_duplicate_idx');"
```
Expected: No rows returned

Step 6: Run TypeScript type check
```bash
bun run typecheck
```
Expected: No errors

Step 7: Test duplicate detection via CLI (get a valid user-id first)
```bash
USER_ID=$(docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -t -c "SELECT id FROM users LIMIT 1;" | tr -d ' \n')
bun run cli insert --user-id "$USER_ID" --content "test duplicate content mse003" --type fact --author-type user
bun run cli insert --user-id "$USER_ID" --content "test duplicate content mse003" --type fact --author-type user
```
Expected: Second insert returns `skipped: true`

Step 8: Clean up test data
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "DELETE FROM memories WHERE content = 'test duplicate content mse003';"
```

**Success Criteria**
- [ ] Migration runs without errors
- [ ] content_hash column exists and is NOT NULL
- [ ] All existing records have content_hash populated
- [ ] Unique index memories_user_project_hash_idx exists
- [ ] Old duplicate indexes removed
- [ ] TypeScript compiles without errors
- [ ] Duplicate detection works via hash

**If All Tests Pass**
Merge `feature/mse-003-content-hash-dedup` into `dev/memory-search-enhancements`

---

### MSE-004: Importance Scoring

#### Description
Add importance column (0.0-1.0) for memory prioritization. Enables future ranking and filtering by importance.

#### Files Changed
| File | Action |
|------|--------|
| `docker/postgres/migration_006_add_importance.sql` | Create |
| `docker/postgres/migration_006_add_importance.sh` | Create |
| `src/domain/model/Memory.ts` | Modify |
| `src/types/index.ts` | Modify |

#### Implementation Details

**migration_006_add_importance.sql**:
```sql
-- Migration 006: Add importance scoring column
-- Range 0.0 to 1.0, default 0.5 (neutral importance)

BEGIN;

-- Add importance column with default
ALTER TABLE memories ADD COLUMN importance FLOAT DEFAULT 0.5 NOT NULL;

-- Add constraint to ensure valid range
ALTER TABLE memories ADD CONSTRAINT memories_importance_range 
  CHECK (importance >= 0.0 AND importance <= 1.0);

-- Index for importance-based queries
CREATE INDEX memories_importance_idx ON memories (user_id, importance DESC);

COMMIT;
```

**migration_006_add_importance.sh**:
```bash
#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="$SCRIPT_DIR/migration_006_add_importance.sql"

echo "Running migration 006: Add importance column..."
docker exec -i -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory < "$SQL_FILE"
echo "Migration 006 complete."
```

**src/domain/model/Memory.ts** changes:
- Add `importance?: number` to `InsertMemoryInput` (optional, defaults to 0.5)
- Add `importance: number` to `DbMemoryRow`
- Add `importance: number` to `RetrievedMemory`

**src/types/index.ts** changes:
- Add `importance?: number` to `RetrieveOptions` for filtering

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-004

**Prerequisites**
- Docker container `ai_memory_db` is running
- MSE-003 merged
- Current branch: `feature/mse-004-importance-scoring`

**Test Steps**

Step 1: Run the migration
```bash
chmod +x docker/postgres/migration_006_add_importance.sh
./docker/postgres/migration_006_add_importance.sh
```
Expected: "Migration 006 complete." without errors

Step 2: Verify importance column exists with default
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "\d memories" | grep importance
```
Expected: `importance | double precision | not null default 0.5`

Step 3: Verify all existing records have importance = 0.5
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT COUNT(*) FROM memories WHERE importance != 0.5;"
```
Expected: `0`

Step 4: Verify constraint exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT conname FROM pg_constraint WHERE conname = 'memories_importance_range';"
```
Expected: `memories_importance_range`

Step 5: Verify index exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexname FROM pg_indexes WHERE indexname = 'memories_importance_idx';"
```
Expected: `memories_importance_idx`

Step 6: Test constraint prevents invalid values
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "UPDATE memories SET importance = 1.5 WHERE id = (SELECT id FROM memories LIMIT 1);" 2>&1 | grep -q "memories_importance_range" && echo "Constraint works"
```
Expected: "Constraint works"

Step 7: Run TypeScript type check
```bash
bun run typecheck
```
Expected: No errors

**Success Criteria**
- [ ] Migration runs without errors
- [ ] importance column exists with default 0.5
- [ ] All existing records have importance = 0.5
- [ ] Check constraint prevents values outside 0.0-1.0
- [ ] Index memories_importance_idx exists
- [ ] TypeScript compiles without errors

**If All Tests Pass**
Merge `feature/mse-004-importance-scoring` into `dev/memory-search-enhancements`

---

### MSE-005: Full-Text Search

#### Description
Add tsvector column with GIN index for PostgreSQL full-text search. Required for hybrid RRF search in MSE-007.

#### Files Changed
| File | Action |
|------|--------|
| `docker/postgres/migration_007_add_fulltext_search.sql` | Create |
| `docker/postgres/migration_007_add_fulltext_search.sh` | Create |

#### Implementation Details

**migration_007_add_fulltext_search.sql**:
```sql
-- Migration 007: Add full-text search support
-- tsvector column with GIN index for fast text search
-- Auto-populated via trigger on insert/update

BEGIN;

-- Add tsvector column
ALTER TABLE memories ADD COLUMN tsv tsvector;

-- Create GIN index for fast full-text queries
CREATE INDEX memories_tsv_idx ON memories USING GIN (tsv);

-- Create trigger function to auto-populate tsv
CREATE OR REPLACE FUNCTION memories_tsv_trigger() RETURNS trigger AS $$
BEGIN
  NEW.tsv := to_tsvector('english', COALESCE(NEW.content, ''));
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

-- Create trigger for insert and update
CREATE TRIGGER memories_tsv_update 
  BEFORE INSERT OR UPDATE OF content ON memories 
  FOR EACH ROW EXECUTE FUNCTION memories_tsv_trigger();

-- Backfill existing records
UPDATE memories SET tsv = to_tsvector('english', content);

COMMIT;
```

**migration_007_add_fulltext_search.sh**:
```bash
#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="$SCRIPT_DIR/migration_007_add_fulltext_search.sql"

echo "Running migration 007: Add full-text search support..."
docker exec -i -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory < "$SQL_FILE"
echo "Migration 007 complete."
```

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-005

**Prerequisites**
- Docker container `ai_memory_db` is running
- MSE-004 merged
- Current branch: `feature/mse-005-fulltext-search`

**Test Steps**

Step 1: Run the migration
```bash
chmod +x docker/postgres/migration_007_add_fulltext_search.sh
./docker/postgres/migration_007_add_fulltext_search.sh
```
Expected: "Migration 007 complete." without errors

Step 2: Verify tsv column exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "\d memories" | grep tsv
```
Expected: `tsv | tsvector |`

Step 3: Verify GIN index exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexname FROM pg_indexes WHERE indexname = 'memories_tsv_idx';"
```
Expected: `memories_tsv_idx`

Step 4: Verify trigger exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT tgname FROM pg_trigger WHERE tgname = 'memories_tsv_update';"
```
Expected: `memories_tsv_update`

Step 5: Verify all existing records have tsv populated
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT COUNT(*) FROM memories WHERE tsv IS NULL;"
```
Expected: `0`

Step 6: Test full-text search works
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT COUNT(*) FROM memories WHERE tsv @@ plainto_tsquery('english', 'test');"
```
Expected: Returns a number (0 or more) without error

Step 7: Test trigger auto-populates on insert
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "INSERT INTO memories (user_id, project_id, content, content_hash, type, author_type, author_id) SELECT user_id, project_id, 'trigger test content', 'abc123trigger', 'fact', 'user', 'test' FROM memories LIMIT 1 RETURNING tsv IS NOT NULL as has_tsv;"
```
Expected: `has_tsv = t`

Step 8: Clean up test record
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "DELETE FROM memories WHERE content_hash = 'abc123trigger';"
```
Expected: `DELETE 1`

**Success Criteria**
- [ ] Migration runs without errors
- [ ] tsv column exists
- [ ] GIN index memories_tsv_idx exists
- [ ] Trigger memories_tsv_update exists
- [ ] All existing records have tsv populated
- [ ] Full-text search query works
- [ ] Trigger auto-populates tsv on new inserts

**If All Tests Pass**
Merge `feature/mse-005-fulltext-search` into `dev/memory-search-enhancements`

---

### MSE-006: Metadata GIN Index

#### Description
Add GIN index on metadata JSONB column for efficient filtering queries.

#### Files Changed
| File | Action |
|------|--------|
| `docker/postgres/migration_008_add_metadata_index.sql` | Create |
| `docker/postgres/migration_008_add_metadata_index.sh` | Create |

#### Implementation Details

**migration_008_add_metadata_index.sql**:
```sql
-- Migration 008: Add GIN index on metadata JSONB
-- Enables efficient queries like: WHERE metadata @> '{"source": "cli"}'

BEGIN;

CREATE INDEX memories_metadata_idx ON memories USING GIN (metadata);

COMMIT;
```

**migration_008_add_metadata_index.sh**:
```bash
#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="$SCRIPT_DIR/migration_008_add_metadata_index.sql"

echo "Running migration 008: Add metadata GIN index..."
docker exec -i -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory < "$SQL_FILE"
echo "Migration 008 complete."
```

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-006

**Prerequisites**
- Docker container `ai_memory_db` is running
- MSE-005 merged
- Current branch: `feature/mse-006-metadata-index`

**Test Steps**

Step 1: Run the migration
```bash
chmod +x docker/postgres/migration_008_add_metadata_index.sh
./docker/postgres/migration_008_add_metadata_index.sh
```
Expected: "Migration 008 complete." without errors

Step 2: Verify GIN index exists
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexname FROM pg_indexes WHERE indexname = 'memories_metadata_idx';"
```
Expected: `memories_metadata_idx`

Step 3: Verify index type is GIN
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SELECT indexdef FROM pg_indexes WHERE indexname = 'memories_metadata_idx';"
```
Expected: Contains `USING gin (metadata)`

Step 4: Test metadata query uses index
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "EXPLAIN (COSTS OFF) SELECT id FROM memories WHERE metadata @> '{\"test\": true}';"
```
Expected: Shows `Bitmap Index Scan on memories_metadata_idx` or similar index usage

**Success Criteria**
- [ ] Migration runs without errors
- [ ] Index memories_metadata_idx exists
- [ ] Index type is GIN
- [ ] Query planner uses index for metadata queries

**If All Tests Pass**
Merge `feature/mse-006-metadata-index` into `dev/memory-search-enhancements`

---

### MSE-007: Hybrid RRF Search

#### Description
Implement Reciprocal Rank Fusion (RRF) search combining vector similarity and full-text search with 70/30 weighting. This becomes the default search method.

#### Files Changed
| File | Action |
|------|--------|
| `src/repositories/memory.ts` | Modify |
| `src/domain/model/Memory.ts` | Modify |
| `src/types/index.ts` | Modify |

#### Implementation Details

**src/domain/model/Memory.ts** changes:
- Add `score?: number` to `RetrievedMemory` interface
- Add `score` to `DbMemoryRow` interface
- Update `mapDbRetrievedMemory` to include score

**src/types/index.ts** changes:
- Update `RetrieveResult.searchMethod` to include `'hybrid'` option

**src/repositories/memory.ts** changes:

Add new `hybridSearch()` method:
```typescript
private async hybridSearch(
  embedding: number[],
  queryText: string,
  options: RetrieveOptions
): Promise<RetrievedMemory[]> {
  const { userId, projectId, authorType, authorId, limit = 10 } = options;
  const embeddingValue = `[${embedding.join(',')}]`;

  const result = await this.sql<DbMemoryRow[]>`
    WITH vector_search AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> ${embeddingValue}::vector) AS rank
      FROM memories 
      WHERE user_id = ${userId}
        ${projectId ? this.sql`AND project_id = ${projectId}` : this.sql``}
        ${authorType ? this.sql`AND author_type = ${authorType}` : this.sql``}
        ${authorId ? this.sql`AND author_id = ${authorId}` : this.sql``}
        AND embedding IS NOT NULL
      ORDER BY embedding <=> ${embeddingValue}::vector 
      LIMIT 20
    ),
    text_search AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(tsv, plainto_tsquery('english', ${queryText})) DESC) AS rank
      FROM memories
      WHERE user_id = ${userId}
        ${projectId ? this.sql`AND project_id = ${projectId}` : this.sql``}
        ${authorType ? this.sql`AND author_type = ${authorType}` : this.sql``}
        ${authorId ? this.sql`AND author_id = ${authorId}` : this.sql``}
        AND tsv @@ plainto_tsquery('english', ${queryText})
      LIMIT 20
    )
    SELECT 
      m.id,
      m.content,
      m.content_hash,
      m.type,
      m.author_type,
      m.author_id,
      m.importance,
      m.metadata,
      m.created_at,
      (0.7 * COALESCE(1.0/(60+v.rank), 0) + 0.3 * COALESCE(1.0/(60+t.rank), 0)) AS score
    FROM vector_search v 
    FULL OUTER JOIN text_search t ON v.id = t.id
    JOIN memories m ON m.id = COALESCE(v.id, t.id)
    ORDER BY score DESC 
    LIMIT ${limit}
  `;

  return result.map(mapDbRetrievedMemory);
}
```

Update `retrieve()` method to use hybrid search as default when query provided.

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-007

**Prerequisites**
- Docker container `ai_memory_db` is running
- MSE-006 merged
- Current branch: `feature/mse-007-hybrid-rrf-search`
- OPENAI_API_KEY environment variable set

**Test Steps**

Step 1: Run TypeScript type check
```bash
bun run typecheck
```
Expected: No errors

Step 2: Start API server in background
```bash
bun run api &
sleep 3
```
Expected: Server starts without errors

Step 3: Verify API is healthy
```bash
curl -s http://localhost:3000/health
```
Expected: `{"status":"ok"}`

Step 4: Get a valid user ID
```bash
USER_ID=$(docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -t -c "SELECT id FROM users LIMIT 1;" | tr -d ' \n')
echo "User ID: $USER_ID"
```

Step 5: Test hybrid search via API
```bash
curl -s "http://localhost:3000/v1/users/$USER_ID/memories?query=test" | jq '.searchMethod'
```
Expected: `"hybrid"`

Step 6: Verify score is returned in results
```bash
curl -s "http://localhost:3000/v1/users/$USER_ID/memories?query=test" | jq 'if .memories | length > 0 then .memories[0] | has("score") else true end'
```
Expected: `true`

Step 7: Test CLI retrieve uses hybrid search
```bash
bun run cli retrieve --user-id "$USER_ID" --query "test" | jq '.searchMethod'
```
Expected: `"hybrid"`

Step 8: Stop API server
```bash
pkill -f "bun run api" 2>/dev/null || true
```

**Success Criteria**
- [ ] TypeScript compiles without errors
- [ ] API server starts successfully
- [ ] Retrieve with query returns searchMethod: "hybrid"
- [ ] Results include score field
- [ ] CLI retrieve works with hybrid search

**If All Tests Pass**
Merge `feature/mse-007-hybrid-rrf-search` into `dev/memory-search-enhancements`

---

### MSE-008: Recency Decay Scoring

#### Description
Add recency decay to search scoring. Recent memories get higher scores with a 7-day decay period and 0.5 floor.

#### Files Changed
| File | Action |
|------|--------|
| `src/repositories/memory.ts` | Modify |

#### Implementation Details

Update `hybridSearch()` method to include recency in scoring:

```typescript
// Updated score calculation with recency decay
// Final Score = (RRF_score * 0.7) + (recency * 0.3)
// Recency = MAX(0.5, 1.0 - age_seconds/604800)

const result = await this.sql<DbMemoryRow[]>`
  WITH vector_search AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> ${embeddingValue}::vector) AS rank
    FROM memories 
    WHERE user_id = ${userId}
      ${projectId ? this.sql`AND project_id = ${projectId}` : this.sql``}
      ${authorType ? this.sql`AND author_type = ${authorType}` : this.sql``}
      ${authorId ? this.sql`AND author_id = ${authorId}` : this.sql``}
      AND embedding IS NOT NULL
    ORDER BY embedding <=> ${embeddingValue}::vector 
    LIMIT 20
  ),
  text_search AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(tsv, plainto_tsquery('english', ${queryText})) DESC) AS rank
    FROM memories
    WHERE user_id = ${userId}
      ${projectId ? this.sql`AND project_id = ${projectId}` : this.sql``}
      ${authorType ? this.sql`AND author_type = ${authorType}` : this.sql``}
      ${authorId ? this.sql`AND author_id = ${authorId}` : this.sql``}
      AND tsv @@ plainto_tsquery('english', ${queryText})
    LIMIT 20
  ),
  rrf_scores AS (
    SELECT 
      COALESCE(v.id, t.id) as id,
      (0.7 * COALESCE(1.0/(60+v.rank), 0) + 0.3 * COALESCE(1.0/(60+t.rank), 0)) AS rrf_score
    FROM vector_search v 
    FULL OUTER JOIN text_search t ON v.id = t.id
  )
  SELECT 
    m.id,
    m.content,
    m.content_hash,
    m.type,
    m.author_type,
    m.author_id,
    m.importance,
    m.metadata,
    m.created_at,
    (
      r.rrf_score * 0.7 + 
      GREATEST(0.5, 1.0 - EXTRACT(EPOCH FROM NOW() - m.created_at) / 604800) * 0.3
    ) AS score
  FROM rrf_scores r
  JOIN memories m ON m.id = r.id
  ORDER BY score DESC 
  LIMIT ${limit}
`;
```

Also update `vectorSearch()` for non-hybrid fallback scenarios to include recency.

#### Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Feature MSE-008

**Prerequisites**
- Docker container `ai_memory_db` is running
- MSE-007 merged
- Current branch: `feature/mse-008-recency-decay-scoring`
- OPENAI_API_KEY environment variable set

**Test Steps**

Step 1: Run TypeScript type check
```bash
bun run typecheck
```
Expected: No errors

Step 2: Get a valid user ID
```bash
USER_ID=$(docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -t -c "SELECT id FROM users LIMIT 1;" | tr -d ' \n')
echo "User ID: $USER_ID"
```

Step 3: Insert a test memory (will be recent)
```bash
bun run cli insert --user-id "$USER_ID" --content "fresh recency test memory about coding patterns" --type fact --author-type user
```
Expected: Insert successful

Step 4: Backdate one existing memory to 14 days ago
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "UPDATE memories SET created_at = NOW() - INTERVAL '14 days' WHERE content LIKE '%fresh recency test%';"
```

Step 5: Insert another recent memory with similar content
```bash
bun run cli insert --user-id "$USER_ID" --content "new recency test memory about coding patterns" --type fact --author-type user
```
Expected: Insert successful

Step 6: Search and verify recency affects ranking
```bash
bun run cli retrieve --user-id "$USER_ID" --query "recency test coding patterns" --limit 5 | jq '.memories[] | {content: .content[0:50], score: .score}'
```
Expected: "new recency test" should have higher score than "fresh recency test" (which was backdated)

Step 7: Clean up test memories
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "DELETE FROM memories WHERE content LIKE '%recency test memory%';"
```

**Success Criteria**
- [ ] TypeScript compiles without errors
- [ ] Recent memories score higher than old memories with similar relevance
- [ ] Score values are reasonable (between 0 and 1)
- [ ] 14+ day old memories have recency factor floored at 0.5

**If All Tests Pass**
Merge `feature/mse-008-recency-decay-scoring` into `dev/memory-search-enhancements`

---

## Execution Checklist

```
Setup
[x] Create .opencode/plan/PLAN_memory_search_enhancements.md (this file)
[ ] Create dev branch: git checkout -b dev/memory-search-enhancements

Feature MSE-001: PostgreSQL Performance Tuning
[ ] Create branch: git checkout -b feature/mse-001-postgresql-performance-tuning
[ ] Edit docker/postgres/postgresql.conf
[ ] Restart container: docker compose restart postgres
[ ] Run test plan with Haiku agent
[ ] On success: git checkout dev/memory-search-enhancements && git merge feature/mse-001-postgresql-performance-tuning
[ ] Delete branch: git branch -d feature/mse-001-postgresql-performance-tuning

Feature MSE-002: HNSW Index Optimization
[ ] Create branch: git checkout -b feature/mse-002-hnsw-index-optimization
[ ] Create migration_004_optimize_hnsw_index.sql
[ ] Create migration_004_optimize_hnsw_index.sh
[ ] Run migration
[ ] Run test plan with Haiku agent
[ ] On success: merge to dev, delete branch

Feature MSE-003: Content Hash Dedup
[ ] Create branch: git checkout -b feature/mse-003-content-hash-dedup
[ ] Create migration_005_add_content_hash.sql
[ ] Create migration_005_add_content_hash.sh
[ ] Update src/domain/model/Memory.ts
[ ] Update src/repositories/memory.ts
[ ] Run migration
[ ] Run test plan with Haiku agent
[ ] On success: merge to dev, delete branch

Feature MSE-004: Importance Scoring
[ ] Create branch: git checkout -b feature/mse-004-importance-scoring
[ ] Create migration_006_add_importance.sql
[ ] Create migration_006_add_importance.sh
[ ] Update src/domain/model/Memory.ts
[ ] Update src/types/index.ts
[ ] Run migration
[ ] Run test plan with Haiku agent
[ ] On success: merge to dev, delete branch

Feature MSE-005: Full-Text Search
[ ] Create branch: git checkout -b feature/mse-005-fulltext-search
[ ] Create migration_007_add_fulltext_search.sql
[ ] Create migration_007_add_fulltext_search.sh
[ ] Run migration
[ ] Run test plan with Haiku agent
[ ] On success: merge to dev, delete branch

Feature MSE-006: Metadata Index
[ ] Create branch: git checkout -b feature/mse-006-metadata-index
[ ] Create migration_008_add_metadata_index.sql
[ ] Create migration_008_add_metadata_index.sh
[ ] Run migration
[ ] Run test plan with Haiku agent
[ ] On success: merge to dev, delete branch

Feature MSE-007: Hybrid RRF Search
[ ] Create branch: git checkout -b feature/mse-007-hybrid-rrf-search
[ ] Update src/domain/model/Memory.ts (add score field)
[ ] Update src/types/index.ts (add hybrid searchMethod)
[ ] Update src/repositories/memory.ts (add hybridSearch, update retrieve)
[ ] Run test plan with Haiku agent
[ ] On success: merge to dev, delete branch

Feature MSE-008: Recency Decay Scoring
[ ] Create branch: git checkout -b feature/mse-008-recency-decay-scoring
[ ] Update src/repositories/memory.ts (add recency to scoring)
[ ] Run test plan with Haiku agent
[ ] On success: merge to dev, delete branch

Final Merge
[ ] Verify all features merged to dev
[ ] Run full integration test
[ ] git checkout master
[ ] git merge dev/memory-search-enhancements
[ ] git branch -d dev/memory-search-enhancements
[ ] git push origin master
```

---

## Final Merge Test Plan

**File Location**: `.opencode/plan/PLAN_memory_search_enhancements.md` - Final Integration

**Prerequisites**
- All 8 features merged to dev/memory-search-enhancements
- Docker container running
- OPENAI_API_KEY set

**Test Steps**

Step 1: Verify database schema
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "\d memories"
```
Expected: Shows content_hash, importance, tsv columns

Step 2: Verify all indexes exist
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "\di memories*"
```
Expected: Shows memories_embedding_idx, memories_tsv_idx, memories_metadata_idx, memories_importance_idx, memories_user_project_hash_idx

Step 3: Verify PostgreSQL settings
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "SHOW shared_buffers; SHOW maintenance_work_mem;"
```
Expected: 16GB, 2GB

Step 4: Test full insert and retrieve flow
```bash
USER_ID=$(docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -t -c "SELECT id FROM users LIMIT 1;" | tr -d ' \n')
bun run cli insert --user-id "$USER_ID" --content "final integration test memory" --type fact --author-type user
bun run cli retrieve --user-id "$USER_ID" --query "integration test" | jq '{searchMethod, count: (.memories | length), hasScore: (.memories[0].score != null)}'
```
Expected: `{searchMethod: "hybrid", count: 1+, hasScore: true}`

Step 5: Clean up
```bash
docker exec -e PGPASSWORD=changeme ai_memory_db psql -U ai_memory -d ai_memory -c "DELETE FROM memories WHERE content = 'final integration test memory';"
```

**Success Criteria**
- [ ] All columns exist (content_hash, importance, tsv)
- [ ] All indexes exist and valid
- [ ] PostgreSQL memory settings applied
- [ ] Hybrid search works with score returned
- [ ] Existing data preserved throughout migrations

**If All Tests Pass**
Merge `dev/memory-search-enhancements` into `master`
