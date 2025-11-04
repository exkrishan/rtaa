/**
 * Ingest Transcript API - Receives transcript chunks from the orchestrator.
 * Validates, logs, and stores chunks in Supabase.
 */

import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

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

    // TODO: Intent detection logic (Phase 2)
    // For now, return placeholder values
    const intent = null;
    const confidence = 0.0;

    return NextResponse.json({
      ok: true,
      intent,
      confidence,
    });
  } catch (err: any) {
    console.error('[ingest-transcript] Error:', err);
    return NextResponse.json(
      { ok: false, error: err.message || String(err) },
      { status: 500 }
    );
  }
}
