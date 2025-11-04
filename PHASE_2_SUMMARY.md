# Phase 2 Implementation Summary: Intent Detection & KB Recommendations

## ✅ Files Created/Modified

### New Files (5)

**Core Library:**
- `/Users/kirti.krishnan/Desktop/Projects/RTAA/rtaa/lib/intent.ts` - Intent detection with OpenAI integration

**API Endpoints:**
- `/Users/kirti.krishnan/Desktop/Projects/RTAA/rtaa/app/api/calls/intent/route.ts` - GET/POST endpoints for intent management
- `/Users/kirti.krishnan/Desktop/Projects/RTAA/rtaa/app/api/debug/intent/route.ts` - Diagnostic endpoint for LLM testing

**Database Migration:**
- `/Users/kirti.krishnan/Desktop/Projects/RTAA/rtaa/data/migrations/002_create_intents.sql` - Intents table schema

**Documentation:**
- `/Users/kirti.krishnan/Desktop/Projects/RTAA/rtaa/PHASE_2_SUMMARY.md` - This file

### Modified Files (1)

- `/Users/kirti.krishnan/Desktop/Projects/RTAA/rtaa/app/api/calls/ingest-transcript/route.ts` - Added intent detection + KB article fetching

---

## 🎯 Feature Overview

Phase 2 adds real-time intent detection and knowledge base recommendations:

1. **Intent Detection**: Each transcript chunk is analyzed by OpenAI (gpt-4o-mini)
2. **Intent Storage**: Detected intents are stored in Supabase `intents` table
3. **KB Recommendations**: Relevant articles are fetched based on detected intent
4. **Graceful Degradation**: System continues to work even if LLM is unavailable

---

## 🔧 Setup Required

### 1. Add OpenAI API Key to `.env.local`

```bash
# Add this to your .env.local file
LLM_API_KEY=sk-your-openai-api-key-here
```

Get your API key from: https://platform.openai.com/api-keys

### 2. Run SQL Migration

Copy and run this in Supabase SQL Editor:

```bash
cat data/migrations/002_create_intents.sql
```

Or copy the SQL directly:

```sql
CREATE TABLE IF NOT EXISTS intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  intent TEXT NOT NULL,
  confidence DOUBLE PRECISION DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(call_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_intents_call_id ON intents(call_id);
CREATE INDEX IF NOT EXISTS idx_intents_call_seq ON intents(call_id, seq);
CREATE INDEX IF NOT EXISTS idx_intents_intent ON intents(intent);
CREATE INDEX IF NOT EXISTS idx_intents_confidence ON intents(confidence);
CREATE INDEX IF NOT EXISTS idx_intents_created_at ON intents(created_at);
```

### 3. Restart Next.js Server

```bash
# Stop any running servers
pkill -f "next dev" || true

# Start fresh
npm run dev
```

---

## 🧪 Smoke Test Commands

### Test 1: Verify LLM Connection

```bash
curl -s "http://localhost:3000/api/debug/intent?text=help%20reset%20my%20password" | jq .
```

**Expected Output:**
```json
{
  "ok": true,
  "intent": "reset_password",
  "confidence": 0.9,
  "llm_configured": true
}
```

### Test 2: Run Full Ingestion with Intent Detection

```bash
npx tsx scripts/start-ingest.ts --callId call-123 --mode dev
```

**Expected Console Output:**
```
[ingest] Starting ingest for callId=call-123, mode=dev
[ingest] Posting chunk seq=1 callId=call-123
[ingest-transcript] Detecting intent for seq: 1
[intent] Calling OpenAI API for intent detection
[intent] Detected intent: { intent: 'customer_support_greeting', confidence: 0.85 }
[ingest-transcript] Intent detected: { intent: 'customer_support_greeting', confidence: 0.85 }
[ingest-transcript] Intent stored in database
[ingest-transcript] Fetching KB articles for intent: customer_support_greeting
[ingest-transcript] Found KB articles: 2
[ingest] Chunk seq=1 posted successfully
...
```

### Test 3: Verify Intent Storage

```bash
curl -s "http://localhost:3000/api/calls/intent?callId=call-123" | jq .
```

**Expected Output:**
```json
{
  "ok": true,
  "intent": "reset_password",
  "confidence": 0.92,
  "seq": 2,
  "created_at": "2025-11-04T10:15:30.123Z"
}
```

### Test 4: Manual Intent Storage

```bash
curl -X POST "http://localhost:3000/api/calls/intent" \
  -H "Content-Type: application/json" \
  -d '{"callId":"test-call","seq":1,"intent":"update_billing","confidence":0.88}' | jq .
```

**Expected Output:**
```json
{
  "ok": true,
  "intent": "update_billing",
  "confidence": 0.88
}
```

### Test 5: Verify Ingest Returns Articles

```bash
curl -X POST "http://localhost:3000/api/calls/ingest-transcript" \
  -H "Content-Type: application/json" \
  -d '{"callId":"test","seq":99,"ts":"2025-11-04T10:00:00Z","text":"I need help resetting my password"}' | jq .
```

**Expected Output:**
```json
{
  "ok": true,
  "intent": "reset_password",
  "confidence": 0.92,
  "articles": [
    {
      "id": "fedca6fd-79bc-41bb-be41-4d2b025c48bf",
      "title": "Resetting Customer Password",
      "snippet": "Guide agents through password reset verification steps.",
      "url": "https://kb.exotel.com/password-reset",
      "tags": ["auth", "password", "reset"]
    }
  ]
}
```

---

## 📊 Expected Console Logs

### Server Console (Next.js):

```
[ingest-transcript] Received chunk { callId: 'call-123', seq: 2, ts: '...', textLength: 53 }
[ingest-transcript] Detecting intent for seq: 2
[intent] Calling OpenAI API for intent detection
[intent] Detected intent: { intent: 'reset_password', confidence: 0.91 }
[ingest-transcript] Intent detected: { intent: 'reset_password', confidence: 0.91 }
[ingest-transcript] Intent stored in database
[ingest-transcript] Fetching KB articles for intent: reset_password
 GET /api/kb/search?query=reset_password 200 in 145ms
[ingest-transcript] Found KB articles: 1
 POST /api/calls/ingest-transcript 200 in 1523ms
```

### CLI Console (start-ingest.ts):

```
[start-ingest] Starting ingestion...
[start-ingest] callId: call-123
[start-ingest] mode: dev
[ingest] Starting ingest for callId=call-123, mode=dev
[ingest] Posting chunk seq=1 callId=call-123
[ingest] Chunk seq=1 posted successfully
[ingest] Posting chunk seq=2 callId=call-123
[ingest] Chunk seq=2 posted successfully
[ingest] Posting chunk seq=3 callId=call-123
[ingest] Chunk seq=3 posted successfully
[ingest] End marker detected, stopping ingest
[call-end] Finalizing call { callId: 'call-123' }
[ingest] Stopped ingest for callId=call-123
```

---

## 🔍 Verify in Supabase

### Check Intents Table

```sql
SELECT
  call_id,
  seq,
  intent,
  confidence,
  created_at
FROM intents
WHERE call_id = 'call-123'
ORDER BY seq;
```

**Expected Result:**
```
call_id   | seq | intent                        | confidence | created_at
----------|-----|-------------------------------|------------|------------
call-123  | 1   | customer_support_greeting     | 0.85       | 2025-11-04...
call-123  | 2   | reset_password               | 0.91       | 2025-11-04...
call-123  | 3   | password_reset_confirmation  | 0.88       | 2025-11-04...
call-123  | 4   | call_closing                 | 0.82       | 2025-11-04...
```

---

## 🚨 Manual Steps Required

### Step 1: Create Intents Table

⚠️ **REQUIRED** - Run the SQL migration in Supabase:

1. Go to: https://supabase.com/dashboard/project/[your-project]/sql/new
2. Paste contents of `data/migrations/002_create_intents.sql`
3. Click "Run"
4. Verify: `SELECT * FROM intents LIMIT 1;` (should return no rows, not an error)

### Step 2: Add OpenAI API Key

⚠️ **REQUIRED** - Add to `.env.local`:

```bash
LLM_API_KEY=sk-your-openai-api-key-here
```

Without this key, intent detection will return `{intent: "unknown", confidence: 0}`.

### Step 3: Restart Server

After adding the API key:

```bash
pkill -f "next dev" || true
npm run dev
```

---

## 🎛️ API Endpoints Reference

### `GET /api/debug/intent?text=...`
Test intent detection directly.

**Example:**
```bash
curl "http://localhost:3000/api/debug/intent?text=I%20forgot%20my%20password"
```

### `POST /api/calls/ingest-transcript`
Now returns intent + KB articles.

**Request:**
```json
{
  "callId": "call-123",
  "seq": 1,
  "ts": "2025-11-04T10:00:00Z",
  "text": "I need help resetting my password"
}
```

**Response:**
```json
{
  "ok": true,
  "intent": "reset_password",
  "confidence": 0.92,
  "articles": [...]
}
```

### `GET /api/calls/intent?callId=...`
Retrieve latest intent for a call.

**Example:**
```bash
curl "http://localhost:3000/api/calls/intent?callId=call-123"
```

### `POST /api/calls/intent`
Manually store an intent.

**Request:**
```json
{
  "callId": "call-123",
  "seq": 5,
  "intent": "technical_support",
  "confidence": 0.75
}
```

---

## 🛡️ Error Handling

Phase 2 implements graceful degradation:

| Scenario | Behavior |
|----------|----------|
| LLM_API_KEY missing | Returns `{intent: "unknown", confidence: 0}` |
| OpenAI API timeout | Returns `{intent: "unknown", confidence: 0}` |
| Supabase insert fails | Logs warning, continues processing |
| KB search fails | Returns empty articles array |
| Invalid intent | Normalizes to valid format (e.g., `reset-password` → `reset_password`) |

---

## 📈 Performance Notes

- **OpenAI API latency**: ~500-1500ms per call
- **Model**: gpt-4o-mini (cost: ~$0.00015 per request)
- **Timeout**: No explicit timeout (uses default fetch timeout)
- **Caching**: Not implemented (future enhancement)
- **Retry logic**: Not implemented (returns unknown on failure)

---

## 🚀 Next Steps

Phase 2 complete! Ready for:

- **Phase 3**: Real-time UI updates via WebSockets
- **Phase 4**: Intent confidence thresholds
- **Phase 5**: Multi-turn context window
- **Phase 6**: Custom intent training data

---

## 📝 Testing Checklist

- [ ] LLM_API_KEY added to `.env.local`
- [ ] Intents table created in Supabase
- [ ] Server restarted with new environment variables
- [ ] `/api/debug/intent` returns valid intent
- [ ] Ingestion detects and stores intents
- [ ] KB articles are returned based on intent
- [ ] Intents table populated with test data
- [ ] Error handling works when LLM unavailable

---

**Current Milestone: v0.2-ingest + Phase 2**
Phase 2 complete — Intent detection operational with OpenAI + KB recommendations
Next phase: Real-time UI updates

---

Generated: 2025-11-04
Phase: 2 (Intent Detection & KB Recommendations)
Status: ✅ Ready for testing
