import { NextResponse } from "next/server";

const STATE_NORMALIZATION: Record<string, string> = {
  "nct of delhi": "Delhi",
  orissa: "Odisha",
  pondicherry: "Puducherry",
  "jammu & kashmir": "Jammu and Kashmir",
  "andaman & nicobar islands": "Andaman and Nicobar Islands",
  "dadra & nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "daman & diu": "Dadra and Nagar Haveli and Daman and Diu",
};

function normalizeState(raw: string): string {
  const cleaned = raw.trim();
  const mapped = STATE_NORMALIZATION[cleaned.toLowerCase()];
  return mapped || cleaned;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pin = (searchParams.get("pin") || "").trim();

  if (!/^[1-9][0-9]{5}$/.test(pin)) {
    return NextResponse.json(
      { valid: false, error: "Please enter a valid 6-digit Indian pincode." },
      { status: 400 }
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: controller.signal,
      next: { revalidate: 86400 },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error("India Post API unavailable");
    }

    const data = await res.json();
    const record = Array.isArray(data) ? data[0] : null;

    if (
      !record ||
      record.Status !== "Success" ||
      !Array.isArray(record.PostOffice) ||
      record.PostOffice.length === 0
    ) {
      return NextResponse.json(
        {
          valid: false,
          error: `Pincode ${pin} was not found in India Post records.`,
        },
        { status: 404 }
      );
    }

    const office = record.PostOffice[0];
    const city = office.District || office.Block || office.Name || "";
    const state = normalizeState(office.State || "");
    const locality = office.Name || "";

    const metroCities = [
      "kolkata",
      "mumbai",
      "delhi",
      "new delhi",
      "bengaluru",
      "bangalore",
      "hyderabad",
      "chennai",
      "pune",
      "ahmedabad",
    ];
    const isMetro = metroCities.some((m) => city.toLowerCase().includes(m));
    const estimatedDays = isMetro ? 3 : 5;

    return NextResponse.json({
      valid: true,
      pincode: pin,
      city,
      state,
      locality,
      estimatedDays,
      codAvailable: true,
    });
  } catch {
    // Graceful fallback if India Post API times out
    return NextResponse.json({
      valid: true,
      pincode: pin,
      city: "",
      state: "",
      locality: "",
      estimatedDays: 4,
      codAvailable: true,
      fallback: true,
    });
  }
}