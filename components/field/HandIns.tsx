'use client'
// Confirming or rejecting an agent's hand-in (cash paid into OWODE's bank account), with the bank slip.
// Used on the agent's own page so the admin can approve straight from there.
import { useState } from 'react'
import { Landmark } from 'lucide-react'
import { field, Handover, naira, dateAndTime, problem } from '../../lib/field'
import { Modal, ErrorBox, Empty, Photo, Btn, inputCls } from './ui'

export function HandinsTab({ list, onDone }: { list: Handover[]; onDone: (m: string) => void }) {
  const [slip, setSlip] = useState<Handover | null>(null)
  const [act, setAct] = useState<{ h: Handover; action: 'confirm' | 'reject' } | null>(null)
  if (!list.length)
    return (
      <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">
        <Empty icon={<Landmark size={20} />} title="No hand-ins waiting">When an agent pays cash into the bank and sends the slip from Owodeexpress, it shows here for you to confirm.</Empty>
      </div>
    )
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Check the slip against the bank account before you confirm. Rejecting puts the cash back on the agent.</p>
      {list.map((h) => {
        const diff = h.expectedAmount - h.declaredAmount
        return (
          <div key={h.id} className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">
            <div className="p-5 flex flex-wrap gap-6 items-start">
              <button onClick={() => setSlip(h)} className="group relative h-28 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-gray-200" aria-label="View bank slip">
                <Photo load={() => field.slip(h.id)} alt={`Bank slip ${h.reference}`} className="h-full w-full" />
                <span className="absolute inset-x-0 bottom-0 bg-blue-950/80 text-white text-[11px] font-semibold py-1 text-center group-hover:bg-blue-900">View slip</span>
              </button>
              <div className="flex-1 min-w-56">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-gray-900">{h.agent ?? 'Agent'}</p>
                  <span className="text-xs font-mono text-gray-500">{h.reference}</span>
                </div>
                <p className="text-sm text-gray-500 mt-0.5">Sent {dateAndTime(h.createdAt)} · {h.collectionCount} payment{h.collectionCount === 1 ? '' : 's'}</p>
                <p className="text-sm text-gray-700 mt-2">
                  {h.bankName ?? 'Bank not given'}
                  {h.depositReference && <> · ref <span className="font-mono">{h.depositReference}</span></>}
                </p>
              </div>
              <dl className="grid grid-cols-3 gap-x-3 sm:gap-x-6 gap-y-1 text-right">
                <dt className="text-xs text-gray-500">Should be</dt>
                <dt className="text-xs text-gray-500">Paid in</dt>
                <dt className="text-xs text-gray-500">{diff > 0 ? 'Short' : diff < 0 ? 'Over' : 'Difference'}</dt>
                <dd className="font-semibold tabular-nums text-gray-900">{naira(h.expectedAmount)}</dd>
                <dd className="font-semibold tabular-nums text-gray-900">{naira(h.declaredAmount)}</dd>
                <dd className={`font-bold tabular-nums ${diff > 0 ? 'text-red-600' : diff < 0 ? 'text-amber-700' : 'text-emerald-600'}`}>{diff ? naira(Math.abs(diff)) : 'None'}</dd>
              </dl>
            </div>
            <div className="px-5 py-3 bg-gray-50/70 border-t border-gray-100 flex gap-3 justify-end">
              <Btn kind="danger" onClick={() => setAct({ h, action: 'reject' })}>Reject</Btn>
              <Btn kind="good" onClick={() => setAct({ h, action: 'confirm' })}>Confirm hand-in</Btn>
            </div>
          </div>
        )
      })}

      {slip && (
        <Modal title={`Bank slip · ${slip.reference}`} onClose={() => setSlip(null)} wide>
          <Photo load={() => field.slip(slip.id)} alt={`Bank slip ${slip.reference}`} className="w-full max-h-[70vh] !object-contain rounded-xl bg-gray-50" />
          <p className="text-sm text-gray-600 mt-3">
            {slip.agent} says {naira(slip.declaredAmount)} went into {slip.bankName ?? 'the bank'}
            {slip.depositReference ? `, reference ${slip.depositReference}` : ''}.
          </p>
        </Modal>
      )}
      {act && (
        <ActionModal
          title={act.action === 'confirm' ? 'Confirm this hand-in?' : 'Reject this hand-in?'}
          noteLabel={act.action === 'confirm' ? 'Note' : 'Why is it rejected?'}
          noteRequired={act.action === 'reject'}
          confirm={act.action === 'confirm' ? 'Yes, money is in the bank' : 'Reject hand-in'}
          kind={act.action === 'confirm' ? 'good' : 'danger'}
          onClose={() => setAct(null)}
          run={async (note) => {
            const r = await field.reviewHandover(act.h.id, act.action, note || undefined)
            setAct(null)
            onDone(r.status === 'CONFIRMED' ? `Hand-in ${r.reference} confirmed` : `Hand-in ${r.reference} rejected. The cash is back on ${act.h.agent ?? 'the agent'}.`)
          }}
        >
          {act.action === 'confirm' ? (
            <p className="text-sm text-gray-600">
              {`${naira(act.h.declaredAmount)} from ${act.h.agent ?? 'the agent'} is in OWODE’s account.`}
              {act.h.expectedAmount - act.h.declaredAmount > 0 && (
                <span className="block mt-2 font-semibold text-red-600">It is {naira(act.h.expectedAmount - act.h.declaredAmount)} short. Add a note on how it will be settled.</span>
              )}
            </p>
          ) : (
            <p className="text-sm text-gray-600">The {act.h.collectionCount} payments go back into {act.h.agent}&apos;s cash in hand, and they are told why.</p>
          )}
        </ActionModal>
      )}
    </div>
  )
}


function ActionModal({
  title, children, noteLabel, noteRequired, confirm, kind = 'primary', onClose, run,
}: {
  title: string; children?: React.ReactNode; noteLabel?: string; noteRequired?: boolean; confirm: string
  kind?: 'primary' | 'good' | 'danger' | 'gold'; onClose: () => void; run: (note: string) => Promise<void>
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async () => {
    if (noteRequired && !note.trim()) {
      setErr(`${noteLabel ?? 'A note'} is needed`)
      return
    }
    setBusy(true)
    setErr('')
    try {
      await run(note.trim())
    } catch (e) {
      setErr(problem(e))
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-4">
        {children}
        {noteLabel && (
          <label className="block">
            <span className="text-sm font-semibold text-blue-900">{noteLabel}{noteRequired ? '' : ' (optional)'}</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={300} className={`${inputCls} mt-2 resize-none`} />
          </label>
        )}
        {err && <ErrorBox>{err}</ErrorBox>}
        <div className="flex gap-3 pt-1">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <div className="flex-1" />
          <Btn kind={kind === 'danger' ? 'red' : kind} busy={busy} onClick={submit}>{confirm}</Btn>
        </div>
      </div>
    </Modal>
  )
}
