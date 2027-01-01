import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import type { RecordingResult } from './callRecorder';

const API = '/api';
const AI_API = '/ai-api/api';
const REPORT_FIELDS = [
  ['condition', 'Condition'],
  ['urgency', 'Urgency'],
  ['what_happened', 'What happened'],
  ['first_aid_given', 'First aid given'],
  ['advice', 'Advice'],
  ['go_to_hospital', 'Go to hospital?'],
] as const;

type ReportField = (typeof REPORT_FIELDS)[number][0];
type ReportValues = Record<ReportField, string>;

interface NoteJob {
  status: string;
  patient_transcript?: TranscriptResult | null;
  doctor_transcript?: TranscriptResult | null;
  merged_transcript?: string;
  draft_note?: string;
  draft_report?: Partial<ReportValues>;
  patient_transcription_error?: string | null;
  doctor_transcription_error?: string | null;
}

interface TranscriptResult {
  text?: string;
  source_text?: string;
  language?: string;
}

interface Props {
  callId: number;
  doctorName: string;
  recording: RecordingResult | null;
  existingReport?: boolean;
  patientName?: string;
  description?: string;
  onDone: () => void;
}

const emptyReport = (): ReportValues => ({
  condition: 'Not confirmed',
  urgency: 'Not confirmed',
  what_happened: 'Not confirmed',
  first_aid_given: 'Not confirmed',
  advice: 'Not confirmed',
  go_to_hospital: 'Not confirmed',
});

function reportPassUrl(token?: string | null): string {
  if (!token) return '';
  return new URL(
    `/api/waiting-room/report/${encodeURIComponent(token)}`,
    window.location.origin,
  ).toString();
}

function formatBilingualTranscript(transcript?: TranscriptResult | null): string {
  const english = transcript?.text?.trim() || '';
  const source = transcript?.source_text?.trim() || '';
  if (!source) return english;

  const language = transcript?.language?.toLowerCase();
  const sourceLabel = language === 'ne' || language === 'nepali'
    ? 'Nepali original'
    : language === 'en' || language === 'english'
      ? 'English original'
      : 'Original language';
  if (!english || source === english) return `${sourceLabel}:\n${source}`;

  const englishLabel = language === 'en' || language === 'english'
    ? 'English formatted transcript'
    : 'English translation';
  return `${sourceLabel}:\n${source}\n\n${englishLabel}:\n${english}`;
}

export default function CallReportReview({
  callId,
  doctorName,
  recording,
  existingReport = false,
  patientName,
  description,
  onDone,
}: Props) {
  const [patientTranscript, setPatientTranscript] = useState('');
  const [doctorTranscript, setDoctorTranscript] = useState('');
  const [mergedTranscript, setMergedTranscript] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [aiDraftNote, setAiDraftNote] = useState('');
  const [aiDraftReport, setAiDraftReport] = useState<ReportValues>(emptyReport);
  const [report, setReport] = useState<ReportValues>(emptyReport);
  const [aiStatus, setAiStatus] = useState('Preparing separate recordings for transcription...');
  const [isTranscribing, setIsTranscribing] = useState(!existingReport);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [approved, setApproved] = useState<{ name: string; at: string } | null>(null);
  const [patientQrDataUrl, setPatientQrDataUrl] = useState('');
  const [patientReportUrl, setPatientReportUrl] = useState('');
  const headers = useMemo(() => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('fastaid_token') || sessionStorage.getItem('fastaid_token')}`,
  }), []);
  const patientUrl = useMemo(
    () => recording?.patientAudio ? URL.createObjectURL(recording.patientAudio) : null,
    [recording?.patientAudio],
  );
  const doctorUrl = useMemo(
    () => recording?.doctorAudio ? URL.createObjectURL(recording.doctorAudio) : null,
    [recording?.doctorAudio],
  );

  useEffect(() => {
    return () => {
      if (patientUrl) URL.revokeObjectURL(patientUrl);
      if (doctorUrl) URL.revokeObjectURL(doctorUrl);
    };
  }, [doctorUrl, patientUrl]);

  useEffect(() => {
    if (!approved) {
      setPatientQrDataUrl('');
      return;
    }
    if (!patientReportUrl) {
      setPatientQrDataUrl('');
      return;
    }
    void QRCode.toDataURL(patientReportUrl, { width: 320, margin: 2 })
      .then(setPatientQrDataUrl)
      .catch(() => setPatientQrDataUrl(''));
  }, [
    approved,
    description,
    doctorTranscript,
    mergedTranscript,
    patientName,
    patientTranscript,
    patientReportUrl,
    report,
  ]);

  useEffect(() => {
    let active = true;
    if (existingReport) {
      const loadSavedReport = async () => {
        try {
          const response = await fetch(`${API}/calls/${callId}/report`, { headers });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Could not load the saved report.');
          if (!active) return;
          setPatientTranscript(data.patient_transcript || '');
          setDoctorTranscript(data.doctor_transcript || '');
          setMergedTranscript(data.merged_transcript || '');
          setDraftNote(data.draft_note || '');
          setPatientReportUrl(reportPassUrl(data.patient_report_token));
          const savedDescription = data.description || description;
          if (savedDescription && savedDescription !== 'Not confirmed') {
            setReport((current) => ({
              ...current,
              what_happened: data.approved_report?.what_happened
                || data.draft_report?.what_happened
                || savedDescription,
            }));
          }
          const originalAiReport = data.ai_draft_report || emptyReport();
          setAiDraftReport(originalAiReport);
          setAiDraftNote(data.ai_draft_note || '');
          setReport(data.approved_report || data.draft_report || emptyReport());
          if (data.report_status === 'approved') {
            setApproved({ name: data.approved_by_name, at: data.approved_at });
            setAiStatus('Approved report loaded from the backend.');
          } else {
            setAiStatus('Saved draft loaded. Review it and approve when ready.');
          }
        } catch (caught) {
          if (!active) return;
          setError(caught instanceof Error ? caught.message : 'Could not load the saved report.');
        }
      };
      void loadSavedReport();
      return () => {
        active = false;
      };
    }

    const processRecordings = async () => {
      setIsTranscribing(true);
      try {
        const form = new FormData();
        if (recording?.patientAudio) {
          form.append('patient_audio', recording.patientAudio, 'patient.webm');
        }
        if (recording?.doctorAudio) {
          form.append('doctor_audio', recording.doctorAudio, 'doctor.webm');
        }
        if (recording?.patientStartOffsetMs !== null && recording?.patientStartOffsetMs !== undefined) {
          form.append('patient_start_offset_ms', String(recording.patientStartOffsetMs));
        }
        if (recording?.doctorStartOffsetMs !== null && recording?.doctorStartOffsetMs !== undefined) {
          form.append('doctor_start_offset_ms', String(recording.doctorStartOffsetMs));
        }
        const started = await fetch(`${AI_API}/note`, { method: 'POST', body: form });
        const startedData = await started.json();
        if (!started.ok) throw new Error(startedData.error || 'AI could not start transcription.');
        let job: NoteJob = startedData;
        if (job.status !== 'completed' && job.status !== 'failed') {
          setAiStatus('AI is transcribing the patient and doctor recordings separately...');
        }
        const deadline = Date.now() + 5 * 60 * 1000;
        while (active && job.status !== 'completed' && job.status !== 'failed') {
          if (Date.now() > deadline) throw new Error('AI transcription timed out. You can enter the report manually.');
          await new Promise((resolve) => window.setTimeout(resolve, 1200));
          const response = await fetch(`${AI_API}/jobs/${startedData.job_id}`);
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Could not load the AI transcript.');
          job = data;
        }
        if (!active) return;
        setPatientTranscript(formatBilingualTranscript(job.patient_transcript));
        setDoctorTranscript(formatBilingualTranscript(job.doctor_transcript));
        setMergedTranscript(job.merged_transcript || '');
        setDraftNote(job.draft_note || '');
        const aiReport = { ...emptyReport(), ...job.draft_report };
        setAiDraftReport(aiReport);
        setAiDraftNote(job.draft_note || '');
        setReport(aiReport);
        const transcriptErrors = [
          job.patient_transcription_error,
          job.doctor_transcription_error,
        ].filter(Boolean);
        setAiStatus(
          transcriptErrors.length
            ? `Transcription needs checking: ${transcriptErrors.join(' ')}`
            : 'Transcription complete. Check every word before saving.',
        );
        setIsTranscribing(false);
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : 'AI transcription failed.');
        setAiStatus('AI transcription unavailable. You can still enter a report manually.');
        setIsTranscribing(false);
      }
    };
    void processRecordings();
    return () => {
      active = false;
    };
  }, [callId, existingReport, headers, recording, retryCount]);

  const saveDraft = async () => {
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`${API}/calls/${callId}/report/draft`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          patient_transcript: patientTranscript,
          doctor_transcript: doctorTranscript,
          merged_transcript: mergedTranscript,
          draft_note: draftNote,
          ai_draft_note: aiDraftNote,
          ai_draft_report: aiDraftReport,
          draft_report: report,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save this draft.');
      setAiStatus('Draft saved. It is not approved or final.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save this draft.');
    } finally {
      setSaving(false);
    }
  };

  const approve = async () => {
    setSaving(true);
    setError('');
    try {
      const draftResponse = await fetch(`${API}/calls/${callId}/report/draft`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          patient_transcript: patientTranscript,
          doctor_transcript: doctorTranscript,
          merged_transcript: mergedTranscript,
          draft_note: draftNote,
          ai_draft_note: aiDraftNote,
          ai_draft_report: aiDraftReport,
          draft_report: report,
        }),
      });
      const draftData = await draftResponse.json();
      if (!draftResponse.ok) throw new Error(draftData.error || 'Could not save this draft.');
      const response = await fetch(`${API}/calls/${callId}/report/approve`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ report }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not approve this report.');
      setApproved({
        name: data.report.approved_by_name,
        at: data.report.approved_at,
      });
      setPatientReportUrl(reportPassUrl(data.patient_report_token));
      setAiStatus('Doctor-approved report saved as final.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not approve this report.');
    } finally {
      setSaving(false);
    }
  };

  const leaveReview = () => {
    if (
      !approved &&
      !window.confirm('Leave without approving? The report will remain a draft.')
    ) {
      return;
    }
    onDone();
  };

  const retryTranscription = () => {
    if (
      !window.confirm(
        'Re-transcribe in the original language and English, replacing the current transcript fields? Your audio is still temporary in this browser.',
      )
    ) {
      return;
    }
    setError('');
    setAiStatus('Retrying transcription...');
    setIsTranscribing(true);
    setRetryCount((current) => current + 1);
  };

  if (isTranscribing && !existingReport) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f7f8] px-4 text-[#111827]">
        <section
          role="status"
          aria-live="polite"
          className="w-full max-w-md rounded-xl border border-[#d0d5dd] bg-white p-8 text-center shadow-sm"
        >
          <div
            aria-hidden="true"
            className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#cbd5e1] border-t-[#0f766e]"
          />
          <h1 className="mt-5 text-xl font-bold">Preparing bilingual transcript</h1>
          <p className="mt-2 text-sm text-[#475569]">
            AI is preparing each original-language transcript and its English version.
            This may take a few minutes.
          </p>
          <p className="mt-2 text-xs text-[#64748b]">
            Keep this page open. You can review and correct the transcript before saving.
          </p>
          <div className="mt-6 space-y-4 text-left">
            <div>
              <h2 className="text-sm font-semibold">Patient audio</h2>
              {patientUrl
                ? <audio className="mt-2 w-full" controls src={patientUrl} />
                : <p className="mt-1 text-xs text-[#64748b]">{recording?.patientError || 'No patient recording.'}</p>}
            </div>
            <div>
              <h2 className="text-sm font-semibold">Doctor audio</h2>
              {doctorUrl
                ? <audio className="mt-2 w-full" controls src={doctorUrl} />
                : <p className="mt-1 text-xs text-[#64748b]">{recording?.doctorError || 'No doctor recording.'}</p>}
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f6f7f8] px-4 py-8 text-[#111827] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0f766e]">
              {approved ? 'APPROVED REPORT' : 'DRAFT — NOT APPROVED'}
            </p>
            <h1 className="mt-1 text-2xl font-bold">Review call recordings and report</h1>
            <p role="status" className="mt-2 text-sm text-[#475569]">{aiStatus}</p>
          </div>
          <button type="button" onClick={leaveReview} className="rounded-lg border border-[#d0d5dd] px-4 py-2 text-sm font-medium">
            Back to dashboard
          </button>
        </div>

        <section className="mt-6 grid gap-4 rounded-xl border border-[#d0d5dd] bg-white p-5 md:grid-cols-2">
          <div>
            <h2 className="font-semibold">Patient audio</h2>
            {patientUrl
              ? <audio className="mt-2 w-full" controls src={patientUrl} />
              : <p className="mt-2 text-sm text-[#64748b]">{recording?.patientError || 'No patient recording.'}</p>}
          </div>
          <div>
            <h2 className="font-semibold">Doctor audio</h2>
            {doctorUrl
              ? <audio className="mt-2 w-full" controls src={doctorUrl} />
              : <p className="mt-2 text-sm text-[#64748b]">{recording?.doctorError || 'No doctor recording.'}</p>}
          </div>
        </section>

        <section className="mt-5 grid gap-4 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-[#d0d5dd] bg-white p-5">
            <h2 className="text-lg font-semibold">Separate transcripts</h2>
            <label className="block text-sm font-medium">
              Patient transcript (original language + English)
              <textarea disabled={Boolean(approved)} value={patientTranscript} onChange={(event) => setPatientTranscript(event.target.value)} rows={5} className="mt-1 w-full rounded-md border border-[#cbd5e1] p-3 font-normal disabled:bg-slate-50" placeholder="Not confirmed" />
            </label>
            <label className="block text-sm font-medium">
              Doctor transcript (original language + English)
              <textarea disabled={Boolean(approved)} value={doctorTranscript} onChange={(event) => setDoctorTranscript(event.target.value)} rows={5} className="mt-1 w-full rounded-md border border-[#cbd5e1] p-3 font-normal disabled:bg-slate-50" placeholder="Not confirmed" />
            </label>
            <label className="block text-sm font-medium">
              Combined transcript, in time order (English; sentence-formatted)
              <textarea disabled={Boolean(approved)} value={mergedTranscript} onChange={(event) => setMergedTranscript(event.target.value)} rows={6} className="mt-1 w-full rounded-md border border-[#cbd5e1] p-3 font-normal disabled:bg-slate-50" placeholder="Not confirmed" />
              <span className="mt-1 block text-xs font-normal text-[#64748b]">
                Adjacent speech segments are joined and punctuation is added; words are not rewritten.
                Check every phrase against the recording.
              </span>
            </label>
            <label className="block text-sm font-medium">
              AI draft note
              <textarea disabled={Boolean(approved)} value={draftNote} onChange={(event) => setDraftNote(event.target.value)} rows={5} className="mt-1 w-full rounded-md border border-[#cbd5e1] p-3 font-normal disabled:bg-slate-50" placeholder="Not confirmed" />
            </label>
          </div>
          <div className="space-y-4 rounded-xl border border-[#d0d5dd] bg-white p-5">
            <h2 className="text-lg font-semibold">Doctor-checked report fields</h2>
            <p className="text-sm text-[#64748b]">Review and edit each field. Unknown information stays “Not confirmed.”</p>
            {REPORT_FIELDS.map(([field, label]) => (
              <label key={field} className="block text-sm font-medium">
                {label}
                <textarea
                  disabled={Boolean(approved)}
                  value={report[field]}
                  onChange={(event) => setReport((current) => ({ ...current, [field]: event.target.value }))}
                  rows={field === 'what_happened' || field === 'advice' ? 3 : 2}
                  className="mt-1 w-full rounded-md border border-[#cbd5e1] p-3 font-normal disabled:bg-slate-50"
                />
              </label>
            ))}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {!existingReport &&
              (recording?.patientAudio || recording?.doctorAudio) && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={retryTranscription}
                  className="rounded-lg border border-amber-600 px-4 py-2.5 text-sm font-semibold text-amber-800 disabled:opacity-50"
                >
                  Re-transcribe in both languages
                </button>
              )}
            {approved && (
              <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
                <p>
                  Approved by {approved.name} at {new Date(approved.at).toLocaleString()}.
                </p>
                {patientQrDataUrl && (
                  <div className="mt-3 rounded-md bg-white p-3 text-center text-[#111827]">
                    <img
                      src={patientQrDataUrl}
                      alt="QR code containing the approved patient transcript and report"
                      className="mx-auto h-64 w-64"
                    />
                    <p className="mt-2 text-xs text-[#475569]">
                      Patient transcript pass — available offline in this QR code.
                    </p>
                  </div>
                )}
              </div>
            )}
            {!approved && (
              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={saving} onClick={() => void saveDraft()} className="rounded-lg border border-[#0f766e] px-4 py-2.5 text-sm font-semibold text-[#0f766e] disabled:opacity-50">
                  Save draft
                </button>
                <button type="button" disabled={saving} onClick={() => void approve()} className="rounded-lg bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {saving ? 'Saving…' : 'Approve final report'}
                </button>
              </div>
            )}
            <p className="text-xs text-[#64748b]">
              Doctor: {doctorName}. Approval records the doctor name and time. Only the approved version is marked final.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
