// ATS checker: compares a member's CV text with a job description using
// Gemini (Google AI Studio key in the GEMINI_API_KEY secret).
//
// Request:  POST { token: string, cv_text: string, jd_text: string }
//           token is the member's session token (migration 046); only signed-in
//           members can use it.
// Response: { status: 'ok', result: { score, summary, matched_keywords,
//             missing_keywords, missing_skills, suggestions } }
//           | { status: 'not_configured' }   (no GEMINI_API_KEY yet)
//           | { status: 'invalid_session' | 'invalid_input' | 'busy' | 'error' }
//
// Privacy: the free Gemini tier may use inputs to improve Google's products, so
// email addresses, phone numbers and links are removed here (the browser also
// strips them) before anything leaves for Google. Nothing is stored.
//
// Deploy: npx supabase functions deploy ats-check --project-ref hstjsaktlmvhwiqbirgh
// Secret: npx supabase secrets set GEMINI_API_KEY=... --project-ref hstjsaktlmvhwiqbirgh

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const MODEL = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
const MAX_CHARS = 15000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function redact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/(https?:\/\/|www\.)\S+/gi, '[link]')
    .replace(/\b(linkedin|facebook|github)\.com\/\S+/gi, '[link]')
    .replace(/(\+?88)?[\s-]?0?1[3-9]\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/g, '[phone]')
    .replace(/\+?\d[\d\s().-]{8,}\d/g, '[phone]')
    .slice(0, MAX_CHARS);
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    score: { type: 'INTEGER', description: '0 to 100: how well the CV matches the job description for an ATS and a recruiter.' },
    summary: { type: 'STRING', description: 'Two or three sentences on the overall fit.' },
    matched_keywords: { type: 'ARRAY', items: { type: 'STRING' } },
    missing_keywords: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Important terms from the job description that the CV lacks.' },
    missing_skills: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Skills or qualifications the job asks for that the CV does not show.' },
    suggestions: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Specific, actionable edits to the CV, most important first.' },
  },
  required: ['score', 'summary', 'matched_keywords', 'missing_keywords', 'missing_skills', 'suggestions'],
};

const PROMPT = `You are an applicant tracking system (ATS) and an experienced recruiter in Bangladesh reviewing a CV from a BBA student or graduate of IBA, University of Rajshahi.
Compare the CV with the job description. Score keyword and skill coverage, relevance of experience, and ATS readability (standard headings, plain text, measurable results).
Be honest and specific. Keep each list to at most 12 short items. Suggestions must be concrete edits the candidate can make today, without inventing experience they do not have.
Contact details have been replaced with [email], [phone] and [link]; ignore those placeholders.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ status: 'error' }, 405);

  let body: { token?: string; cv_text?: string; jd_text?: string };
  try {
    body = await req.json();
  } catch {
    return json({ status: 'invalid_input' });
  }

  const cv = String(body.cv_text || '').trim();
  const jd = String(body.jd_text || '').trim();
  if (cv.length < 80 || jd.length < 80) return json({ status: 'invalid_input' });

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data: profileId, error: sessionError } = await supabase.rpc('member_tools_profile', { p_token: String(body.token || '') });
  if (sessionError) return json({ status: 'error' });
  if (!profileId) return json({ status: 'invalid_session' });

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return json({ status: 'not_configured' });

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: `JOB DESCRIPTION:\n${redact(jd)}\n\nCV:\n${redact(cv)}` }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  // Free tier quota used up, or the model is overloaded.
  if (res.status === 429 || res.status === 503) return json({ status: 'busy' });
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    console.error('Gemini rejected the request', res.status, await res.text());
    return json({ status: 'not_configured' });
  }
  if (!res.ok) {
    console.error('Gemini error', res.status, await res.text());
    return json({ status: 'error' });
  }

  try {
    const out = await res.json();
    const text = out?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '';
    const parsed = JSON.parse(text);
    const list = (v: unknown) => (Array.isArray(v) ? v.map(String).slice(0, 15) : []);
    return json({
      status: 'ok',
      result: {
        score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0))),
        summary: String(parsed.summary || ''),
        matched_keywords: list(parsed.matched_keywords),
        missing_keywords: list(parsed.missing_keywords),
        missing_skills: list(parsed.missing_skills),
        suggestions: list(parsed.suggestions),
      },
    });
  } catch (e) {
    console.error('Could not parse Gemini output', e);
    return json({ status: 'error' });
  }
});
