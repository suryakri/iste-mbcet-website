import { NextRequest, NextResponse } from 'next/server';
import { lookupSchema } from '@/lib/validation/registration';
import { checkDuplicateRegistration } from '@/lib/googleSheets';
import { generateUpiQrDataUrl } from '@/lib/generateUpiQr';

const EVENT_FEE_INR = 100;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate payload with Zod
    const validationResult = lookupSchema.safeParse(body);
    if (!validationResult.success) {
      const firstError = validationResult.error.issues[0]?.message || 'Invalid input';
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const { email, eventId } = validationResult.data;

    const check = await checkDuplicateRegistration(eventId, email);

    if (check.isDuplicate) {
      let qrDataUrl = '';
      if (check.registrationId) {
        try {
          qrDataUrl = await generateUpiQrDataUrl({
            amount: EVENT_FEE_INR,
            transactionRef: check.registrationId,
            note: `ISTE Reg ${check.registrationId.slice(0, 8)}`,
          });
        } catch (qrErr) {
          console.error('[Lookup QR Generation Error]:', qrErr);
        }
      }

      return NextResponse.json({
        found: true,
        registrationId: check.registrationId,
        paymentStatus: check.paymentStatus,
        fullName: check.fullName,
        qrDataUrl,
        amount: EVENT_FEE_INR,
      });
    }

    return NextResponse.json({
      found: false,
      message: 'No existing registration found for this email.',
    });
  } catch (error: any) {
    console.error('[API /api/register/lookup Error]:', error);

    return NextResponse.json(
      { error: 'Failed to look up registration status.' },
      { status: 500 }
    );
  }
}
