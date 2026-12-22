"use client";
import { SAMPLE_MODE } from "@/lib/config";
import { sample } from "@/lib/sample";
export default function SampleStrip() {
  if (!SAMPLE_MODE) return null;
  return <div className="sample-strip" role="note"><span><b>Preview.</b> No sign-in details needed yet. What you add is kept in this browser only.</span><button type="button" onClick={() => sample.reset()}>Clear my data</button></div>;
}
