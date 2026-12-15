import { Camera, LinkSimple, Trash } from '@phosphor-icons/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { PaperInput } from '@/components/PaperInput';
import type { PortadaNueva } from '../hooks';
import { esUrlImagenValida } from '../portada';
import { PortadaLibro } from './Portada';

/**
 * Selector de portada (§3.5): subir (cámara o galería), pegar una URL o volver al lomo.
 * `valor` undefined = sin cambios respecto de la portada actual.
 */
export function PortadaPicker({
  actualSrc,
  titulo,
  autor,
  valor,
  onChange,
}: {
  actualSrc: string | null;
  titulo: string;
  autor: string;
  valor: PortadaNueva | undefined;
  onChange: (v: PortadaNueva | undefined) => void;
}) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [modoUrl, setModoUrl] = useState(valor?.tipo === 'url');
  const [url, setUrl] = useState(valor?.tipo === 'url' ? valor.url : '');
  const archivo = valor?.tipo === 'archivo' ? valor.archivo : null;
  const vistaArchivo = useMemo(() => (archivo ? URL.createObjectURL(archivo) : null), [archivo]);
  useEffect(
    () => () => {
      if (vistaArchivo) URL.revokeObjectURL(vistaArchivo);
    },
    [vistaArchivo],
  );

  const src =
    valor === undefined
      ? actualSrc
      : valor.tipo === 'quitar'
        ? null
        : valor.tipo === 'url'
          ? esUrlImagenValida(valor.url)
            ? valor.url
            : null
          : vistaArchivo;

  const urlError =
    modoUrl && url.trim() && !esUrlImagenValida(url)
      ? 'Pegá una URL que empiece con https://'
      : undefined;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-display text-caption tracking-[0.14em] text-sepia-700 uppercase">
        Portada
      </legend>
      <div className="flex items-start gap-4">
        <div className="w-24 shrink-0">
          <PortadaLibro src={src} titulo={titulo.trim() || 'Sin título'} autor={autor} compacto />
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <input
            ref={fileRef}
            id={inputId}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Subir una imagen de portada"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setModoUrl(false);
                onChange({ tipo: 'archivo', archivo: f });
              }
              e.target.value = '';
            }}
          />
          <Button
            variant="tertiary"
            surface="paper"
            compact
            className="justify-start"
            icon={<Camera size={20} aria-hidden="true" />}
            onClick={() => fileRef.current?.click()}
          >
            Subir imagen
          </Button>
          <Button
            variant="tertiary"
            surface="paper"
            compact
            className="justify-start"
            aria-pressed={modoUrl}
            icon={<LinkSimple size={20} aria-hidden="true" />}
            onClick={() => setModoUrl((m) => !m)}
          >
            Pegar URL
          </Button>
          {(src || valor?.tipo === 'archivo') && (
            <Button
              variant="tertiary"
              surface="paper"
              compact
              className="justify-start"
              icon={<Trash size={20} aria-hidden="true" />}
              onClick={() => {
                setModoUrl(false);
                setUrl('');
                onChange({ tipo: 'quitar' });
              }}
            >
              Usar el lomo
            </Button>
          )}
        </div>
      </div>
      {modoUrl && (
        <PaperInput
          label="URL de la imagen"
          type="url"
          inputMode="url"
          value={url}
          placeholder="https://…"
          error={urlError}
          onChange={(e) => {
            const v = e.target.value;
            setUrl(v);
            onChange(esUrlImagenValida(v) ? { tipo: 'url', url: v.trim() } : undefined);
          }}
        />
      )}
      {valor?.tipo === 'archivo' && (
        <p className="text-body-sm text-sepia-700">
          Se guarda achicada (600 px, menos de 150 KB) al guardar el libro.
        </p>
      )}
    </fieldset>
  );
}
