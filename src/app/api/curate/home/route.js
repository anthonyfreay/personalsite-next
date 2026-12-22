// Dev-only endpoint behind the Home tab of /curate.
//
// GET  -> { picks, photos, moved }: the saved landing page list, every photo
//         in every gallery for the contact sheet, and the recorded moves
// POST { picks } -> rewrite src/lib/galleries/home.js to exactly that order
//
// Refuses outside `next dev` for the same reason /api/curate does: writing
// source files from an HTTP handler is only acceptable on a developer's own
// machine.

import { NextResponse } from 'next/server';
import { rejectForeignWrite } from '@/lib/galleries/dev-request';
import {
  loadAllPhotos,
  loadHomePicks,
  loadMovedImages,
  saveHomePicks,
} from '@/lib/galleries/manifest-io';

export const dynamic = 'force-dynamic';

const DEV = process.env.NODE_ENV === 'development';

const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 });
const badRequest = (message) => NextResponse.json({ error: message }, { status: 400 });

export async function GET() {
  if (!DEV) return notFound();
  return NextResponse.json({
    picks: await loadHomePicks(),
    photos: await loadAllPhotos(),
    moved: await loadMovedImages(),
  });
}

export async function POST(request) {
  if (!DEV) return notFound();
  const refusal = rejectForeignWrite(request);
  if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });

  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest('Body must be JSON');
  }

  try {
    return NextResponse.json(await saveHomePicks(body?.picks));
  } catch (error) {
    return badRequest(error.message);
  }
}
