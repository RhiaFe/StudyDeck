import { useRef } from 'react'
import { actions, useStore } from '../lib/store'
import { AI_LABEL, useAiEngine } from '../lib/ai'
import { useCloud } from '../lib/cloud'
import { Button, Card, Pill } from '../components/ui'

export default function Settings() {
  const profile = useStore((s) => s.profile)
  const { session } = useCloud()
  const engine = useAiEngine()
  const fileRef = useRef<HTMLInputElement>(null)
  function backup() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([actions.exportBackup()], { type: 'application/json' }))
    a.download = 'studydeck-backup.json'; a.click()
  }
  return (
    <div className="max-w-xl space-y-5 pt-2">
      <h1 className="text-3xl">Settings</h1>
      <Card className="space-y-4">
        <label className="flex items-center justify-between gap-3 font-bold">Daily XP goal
          <select value={profile.dailyGoal} onChange={(e) => actions.setDailyGoal(Number(e.target.value))} className="rounded-full border-2 border-slate-200 px-4 py-2">
            {[20, 50, 100, 200].map((g) => <option key={g} value={g}>{g} XP</option>)}
          </select>
        </label>
        <p className="flex items-center justify-between font-bold">AI generation <Pill tone={engine === 'offline' ? 'slate' : 'brand'}>{AI_LABEL[engine]}</Pill></p>
        <p className="flex items-center justify-between font-bold">Account <Pill tone={session ? 'brand' : 'slate'}>{session ? `Synced as @${profile.username}` : 'This device only'}</Pill></p>
      </Card>
      <Card className="space-y-3">
        <p className="font-black">Your data</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={backup}>Download backup</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>Restore backup</Button>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return
            try { actions.importBackup(await f.text()); alert('Backup restored.') } catch (err) { alert((err as Error).message) }
          }} />
          <Button variant="danger" onClick={() => { if (confirm('Erase all decks and progress on this device?')) actions.resetAll() }}>Reset this device</Button>
        </div>
      </Card>
    </div>
  )
}
