// app/api/kb/search/route.ts

import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get('query') || '').trim();

    if (!q) {
      // return top 3 articles if no query
      const { data, error } = await supabase
        .from('kb_articles')
        .select('id,title,snippet,url,tags')
        .limit(3);
      if (error) throw error;
      return NextResponse.json({ ok: true, results: data });
    }

    // simple ILIKE search across title and snippet
    const { data, error } = await supabase
      .from('kb_articles')
      .select('id,title,snippet,url,tags')
      .or(`title.ilike.%${q}%,snippet.ilike.%${q}%`)
      .limit(3);

    if (error) throw error;
    return NextResponse.json({ ok: true, results: data });
  } catch (err: any) {
    console.error('kb search error', err?.message ?? err);
    return NextResponse.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
  }
}



