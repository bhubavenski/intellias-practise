import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import {
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from '@heroicons/react/24/outline';
import { useState, type ChangeEvent } from 'react';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import { Button } from './ui/button';

type CropShape = 'round' | 'rect';

type ImageCropDialogProps = {
  /** The image to crop; the dialog is open while there is one. */
  imageUrl: string | undefined;
  title: string;
  /** Width over height of the crop. */
  aspect: number;
  shape: CropShape;
  onCancel: () => void;
  /** The chosen area of the image, in its own pixels. */
  onCrop: (area: Area) => void;
};

type CropAreaProps = Omit<ImageCropDialogProps, 'imageUrl' | 'title'> & { imageUrl: string };

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

/** Asks the user which part of an image to keep, by moving and zooming it under a frame. */
export function ImageCropDialog({ imageUrl, title, ...cropAreaProps }: ImageCropDialogProps) {
  const isOpen = imageUrl !== undefined;

  return (
    <Dialog open={isOpen} onClose={cropAreaProps.onCancel} className="relative z-50">
      <div className="fixed inset-0 bg-black/50" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-xl rounded-3xl bg-white p-5 shadow-xl sm:p-6">
          <DialogTitle className="text-lg font-semibold text-ink-950">{title}</DialogTitle>
          {imageUrl && <CropArea key={imageUrl} imageUrl={imageUrl} {...cropAreaProps} />}
        </DialogPanel>
      </div>
    </Dialog>
  );
}

function CropArea({ imageUrl, aspect, shape, onCancel, onCrop }: CropAreaProps) {
  const { crop, zoom, area, setCrop, setZoom, keepArea } = useCropArea();
  const hasArea = area !== undefined;

  return (
    <>
      <div className="relative mt-4 h-72 overflow-hidden rounded-2xl bg-neutral-900 sm:h-80">
        <Cropper
          image={imageUrl}
          crop={crop}
          zoom={zoom}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          aspect={aspect}
          cropShape={shape}
          showGrid={false}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={keepArea}
        />
      </div>
      <label className="mt-4 flex items-center gap-3 text-neutral-500">
        <MagnifyingGlassMinusIcon className="size-5" aria-hidden="true" />
        <span className="sr-only">Zoom</span>
        <input
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={changeZoom}
          className="flex-1 cursor-pointer accent-neutral-900"
        />
        <MagnifyingGlassPlusIcon className="size-5" aria-hidden="true" />
      </label>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={saveArea} disabled={!hasArea}>
          Save
        </Button>
      </div>
    </>
  );

  function changeZoom(event: ChangeEvent<HTMLInputElement>) {
    setZoom(Number(event.target.value));
  }

  function saveArea() {
    if (area) onCrop(area);
  }
}

function useCropArea() {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [area, setArea] = useState<Area>();

  return { crop, zoom, area, setCrop, setZoom, keepArea };

  function keepArea(_areaInPercent: Area, areaInPixels: Area) {
    setArea(areaInPixels);
  }
}
