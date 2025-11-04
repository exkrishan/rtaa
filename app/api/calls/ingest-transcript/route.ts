/**
 * Ingest Transcript API - Receives transcript chunks from the orchestrator.
 * Validates, logs, stores chunks, detects intent, and fetches KB articles.
 */

import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { detectIntent } from '@/lib/intent';

interface IngestRequest {
  callId: string;
  seq: number;
  ts: string;
  text: string;
}

export async function POST(req: Request) {
  try {
    const body: IngestRequest = await req.json();

    // Validate required fields
    if (!body.callId || body.seq === undefined || !body.ts || !body.text) {
      return NextResponse.json(
        { ok: false, error: 'Missing required fields: callId, seq, ts, text' },
        { status: 400 }
      );
    }

    console.info('[ingest-transcript] Received chunk', {
      callId: body.callId,
      seq: body.seq,
      ts: body.ts,
      textLength: body.text.length,
    });

    // Insert into Supabase ingest_events table
    try {
      const { data, error } = await supabase.from('ingest_events').insert({
        call_id: body.callId,
        seq: body.seq,
        ts: body.ts,
        text: body.text,
        created_at: new Date().toISOString(),
      }).select();

      if (error) {
        console.error('[ingest-transcript] Supabase insert error:', error);
        // Don't fail the request, just log it
        console.warn('[ingest-transcript] Continuing despite Supabase error');
      } else {
        console.info('[ingest-transcript] Stored in Supabase:', data);
      }
    } catch (supabaseErr) {
      console.error('[ingest-transcript] Supabase error:', supabaseErr);
      // Continue processing even if Supabase fails
    }

    // Phase 2: Intent detection and KB article recommendations
    let intent = 'unknown';
    let confidence = 0.0;
    let articles: Array<{ id: string; title: string; snippet: string; url: string }> = [];

    try {
      // Detect intent from the transcript text
      console.info('[ingest-transcript] Detecting intent for seq:', body.seq);
      const intentResult = await detectIntent(body.text);
      intent = intentResult.intent;
      confidence = intentResult.confidence;

      console.info('[ingest-transcript] Intent detected:', { intent, confidence });

      // Store intent in database
      try {
        const { error: intentError } = await supabase.from('intents').insert({
          call_id: body.callId,
          seq: body.seq,
          intent,
          confidence,
          created_at: new Date().toISOString(),
        });

        if (intentError) {
          console.error('[ingest-transcript] Failed to store intent:', intentError);
        } else {
          console.info('[ingest-transcript] Intent stored in database');
        }
      } catch (intentDbErr) {
        console.error('[ingest-transcript] Intent DB error:', intentDbErr);
      }

      // Fetch relevant KB articles based on intent
      if (intent && intent !== 'unknown') {
        try {
          console.info('[ingest-transcript] Fetching KB articles for intent:', intent);

          const kbUrl = `http://localhost:3000/api/kb/search?query=${encodeURIComponent(intent)}`;
          const kbResponse = await fetch(kbUrl);

          if (kbResponse.ok) {
            const kbData = await kbResponse.json();
            if (kbData.ok && kbData.results) {
              articles = kbData.results.slice(0, 3); // Top 3 articles
              console.info('[ingest-transcript] Found KB articles:', articles.length);
            }
          } else {
            console.warn('[ingest-transcript] KB search failed:', kbResponse.status);
          }
        } catch (kbErr) {
          console.error('[ingest-transcript] KB fetch error:', kbErr);
          // Continue without articles
        }
      }
    } catch (intentErr) {
      console.error('[ingest-transcript] Intent detection error:', intentErr);
      // Fallback to unknown intent
      intent = 'unknown';
      confidence = 0.0;
    }

    return NextResponse.json({
      ok: true,
      intent,
      confidence,
      articles,
    });
  } catch (err: any) {
    console.error('[ingest-transcript] Error:', err);
    return NextResponse.json(
      { ok: false, error: err.message || String(err) },
      { status: 500 }
    );
  }
}
