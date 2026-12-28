import { useEffect, useRef, useState } from 'react'
import { readScan, type Scan } from './label'
import { ErrorBox, Field, useAction, useDebounced } from './ui'

// Leitura pela camera: existe no Chrome do Android; onde nao existe, o botao nao aparece.
interface Detector { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> }
const DetectorClass = (window as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
const touch = matchMedia('(pointer: coarse)').matches
const canUseCamera = touch && !!DetectorClass && !!navigator.mediaDevices

const UNKNOWN = 'Este código não traz os dados do aparelho. Bipe o QR code ou o código de barras do IMEI.'

/** Um campo so: descobre sozinho se veio o QR code ou o codigo de barras. */
export function ScanBox({ onScan }: { onScan: (scan: NonNullable<Scan>) => Promise<string> }) {
  const [text, setText] = useState('')
  const [done, setDone] = useState('')
  const [camera, setCamera] = useState(false)
  const { busy, error, run } = useAction()
  const settled = useDebounced(text, 400)

  function read(value: string) {
    if (!value.trim() || busy) return
    setText('')
    setDone('')
    run(async () => {
      const scan = readScan(value)
      if (!scan) throw new Error(UNKNOWN)
      setDone(await onScan(scan))
    })
  }

  // Leitor configurado sem Enter no fim: le sozinho quando o codigo ja esta completo.
  useEffect(() => {
    const scan = settled === text ? readScan(settled) : null
    if (scan && ('label' in scan || /^\d+$/.test(scan.serial))) read(settled)
  }, [settled])

  return (
    <section className="card scan">
      <Field label="Bipar etiqueta" hint="QR code preenche tudo. Código de barras preenche o IMEI. Sem etiqueta, preencha abaixo.">
        <input autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus={!touch} value={text}
          placeholder={busy ? 'Lendo…' : 'Clique aqui e bipe'}
          onChange={(e) => setText(e.target.value)} onBlur={() => read(text)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); read(text) } }} />
      </Field>
      {canUseCamera && !camera && <button type="button" onClick={() => setCamera(true)}>Ler com a câmera</button>}
      {camera && <Camera onClose={() => setCamera(false)} onRead={(value) => { setCamera(false); read(value) }} />}
      <ErrorBox message={error} />
      <p className="done" role="status">{done}</p>
    </section>
  )
}

function Camera({ onRead, onClose }: { onRead: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout>
    let open = true
    const detector = new DetectorClass!({ formats: ['qr_code', 'code_128', 'code_39'] })

    async function look() {
      // Ignora o que nao serve (ex.: o codigo interno da etiqueta) e continua procurando.
      const found = await detector.detect(video.current!).catch(() => [])
      if (!open) return
      const codes = found.map((c) => c.rawValue).filter(readScan)
      const best = codes.find((c) => 'label' in readScan(c)!) ?? codes[0]
      if (best) onRead(best)
      else timer = setTimeout(look, 200)
    }

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } }).then(async (s) => {
      stream = s
      if (!open) return s.getTracks().forEach((t) => t.stop())
      video.current!.srcObject = s
      await video.current!.play()
      look()
    }).catch(() => { if (open) setError('Não foi possível abrir a câmera. Confira a permissão no navegador.') })

    return () => {
      open = false
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="camera">
      {error ? <ErrorBox message={error} /> : <video ref={video} muted playsInline aria-label="Câmera: aponte para a etiqueta" />}
      <button type="button" onClick={onClose}>Fechar câmera</button>
    </div>
  )
}
