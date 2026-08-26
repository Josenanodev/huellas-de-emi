import {
  DEFAULT_GESTURE,
  MAIN_ASPECT,
  MAX_ZOOM,
  MIN_ZOOM,
  THUMB_ASPECT,
  clampGesture,
  panGesture,
  type Gesture,
  type Size,
} from '../utils/imageGeometry';
import {
  decodeImageFile,
  drawCropPreview,
  exportCroppedWebpPair,
  ImageCropError,
  type DecodedImageSource,
} from '../utils/imageCropExport';

export type ImageCropEditorResult = {
  main: Blob;
  thumb: Blob;
};

export type ImageCropEditorOptions = {
  dialog: HTMLDialogElement;
  mainCanvas: HTMLCanvasElement;
  thumbCanvas: HTMLCanvasElement;
  zoomInput: HTMLInputElement;
  statusEl: HTMLElement;
  saveButton: HTMLButtonElement;
  cancelButton: HTMLButtonElement;
  resetButton: HTMLButtonElement;
  onError?: (error: unknown) => void;
};

/**
 * Modal crop editor: 4:3 draggable preview + 1:1 thumb preview.
 * Preview and export share the same gesture / sourceRect geometry.
 */
export class ImageCropEditor {
  private readonly dialog: HTMLDialogElement;
  private readonly mainCanvas: HTMLCanvasElement;
  private readonly thumbCanvas: HTMLCanvasElement;
  private readonly zoomInput: HTMLInputElement;
  private readonly statusEl: HTMLElement;
  private readonly saveButton: HTMLButtonElement;
  private readonly cancelButton: HTMLButtonElement;
  private readonly resetButton: HTMLButtonElement;

  private decoded: DecodedImageSource | null = null;
  private gesture: Gesture = { ...DEFAULT_GESTURE };
  private frameSize: Size = { w: 1, h: 1 };
  private resizeObserver: ResizeObserver | null = null;
  private pointerId: number | null = null;
  private lastPointer: { x: number; y: number } | null = null;
  private busy = false;
  private resolveOpen: ((result: ImageCropEditorResult | null) => void) | null = null;
  private onError: ((error: unknown) => void) | undefined;

  constructor(options: ImageCropEditorOptions) {
    this.dialog = options.dialog;
    this.mainCanvas = options.mainCanvas;
    this.thumbCanvas = options.thumbCanvas;
    this.zoomInput = options.zoomInput;
    this.statusEl = options.statusEl;
    this.saveButton = options.saveButton;
    this.cancelButton = options.cancelButton;
    this.resetButton = options.resetButton;
    this.onError = options.onError;

    this.zoomInput.min = String(MIN_ZOOM);
    this.zoomInput.max = String(MAX_ZOOM);
    this.zoomInput.step = '0.01';

    this.zoomInput.addEventListener('input', () => {
      if (!this.decoded || this.busy) return;
      this.gesture = clampGesture(this.decoded.size, {
        ...this.gesture,
        z: Number(this.zoomInput.value) || MIN_ZOOM,
      });
      this.paint();
    });

    this.resetButton.addEventListener('click', () => {
      if (!this.decoded || this.busy) return;
      this.gesture = clampGesture(this.decoded.size, { ...DEFAULT_GESTURE });
      this.zoomInput.value = String(this.gesture.z);
      this.paint();
    });

    this.cancelButton.addEventListener('click', () => this.close(null));
    this.saveButton.addEventListener('click', () => void this.handleSave());

    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (!this.busy) this.close(null);
    });

    this.mainCanvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    this.mainCanvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    this.mainCanvas.addEventListener('pointerup', (event) => this.onPointerUp(event));
    this.mainCanvas.addEventListener('pointercancel', (event) => this.onPointerUp(event));
  }

  open(file: File): Promise<ImageCropEditorResult | null> {
    return new Promise((resolve, reject) => {
      void (async () => {
        this.resolveOpen = resolve;
        this.setBusy(true, 'Procesando…');

        try {
          this.releaseDecoded();
          this.decoded = await decodeImageFile(file);
          this.gesture = clampGesture(this.decoded.size, { ...DEFAULT_GESTURE });
          this.zoomInput.value = String(this.gesture.z);
          this.setBusy(false, '');
          this.dialog.showModal();
          this.attachResizeObserver();
          this.syncCanvasBackingStore();
          this.paint();
        } catch (error) {
          this.setBusy(false, '');
          this.resolveOpen = null;
          reject(error);
        }
      })();
    });
  }

  private async handleSave(): Promise<void> {
    if (!this.decoded || this.busy) return;

    this.setBusy(true, 'Procesando…');
    try {
      const pair = await exportCroppedWebpPair(
        this.decoded.source,
        this.decoded.size,
        this.gesture,
      );
      this.close(pair);
    } catch (error) {
      this.setBusy(false, '');
      this.onError?.(error);
    }
  }

  private close(result: ImageCropEditorResult | null): void {
    if (this.dialog.open) this.dialog.close();
    this.detachResizeObserver();
    this.releaseDecoded();
    this.mainCanvas.style.width = "";
    this.mainCanvas.style.height = "";
    this.frameSize = { w: 1, h: 1 };
    this.setBusy(false, "");
    const resolve = this.resolveOpen;
    this.resolveOpen = null;
    resolve?.(result);
  }

  private setBusy(isBusy: boolean, status: string): void {
    this.busy = isBusy;
    this.dialog.setAttribute('aria-busy', isBusy ? 'true' : 'false');
    this.statusEl.textContent = status;
    this.saveButton.disabled = isBusy;
    this.cancelButton.disabled = isBusy;
    this.resetButton.disabled = isBusy;
    this.zoomInput.disabled = isBusy;
    this.mainCanvas.style.pointerEvents = isBusy ? 'none' : 'auto';
  }

  private attachResizeObserver(): void {
    this.detachResizeObserver();
    this.resizeObserver = new ResizeObserver(() => {
      this.syncCanvasBackingStore();
      this.paint();
    });
    this.resizeObserver.observe(this.mainCanvas.parentElement ?? this.mainCanvas);
  }

  private detachResizeObserver(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private syncCanvasBackingStore(): void {
    const wrap = this.mainCanvas.parentElement;
    const availableWidth = Math.max(
      1,
      wrap?.clientWidth || this.mainCanvas.clientWidth || 1,
    );

    let cssWidth = availableWidth;
    let cssHeight = Math.max(1, Math.round(cssWidth * (3 / 4)));

    const maxHeightRaw = getComputedStyle(this.mainCanvas).maxHeight;
    const maxHeight =
      maxHeightRaw === "none" ? Number.POSITIVE_INFINITY : parseFloat(maxHeightRaw);

    if (Number.isFinite(maxHeight) && cssHeight > maxHeight) {
      cssHeight = Math.max(1, Math.floor(maxHeight));
      cssWidth = Math.max(1, Math.round(cssHeight * (4 / 3)));
    }

    if (this.frameSize.w === cssWidth && this.frameSize.h === cssHeight) {
      return;
    }

    this.frameSize = { w: cssWidth, h: cssHeight };
    this.mainCanvas.style.width = `${cssWidth}px`;
    this.mainCanvas.style.height = `${cssHeight}px`;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.mainCanvas.width = Math.round(cssWidth * dpr);
    this.mainCanvas.height = Math.round(cssHeight * dpr);

    this.thumbCanvas.width = 192;
    this.thumbCanvas.height = 192;
  }

  private paint(): void {
    if (!this.decoded) return;
    drawCropPreview(
      this.mainCanvas,
      this.decoded.source,
      this.decoded.size,
      this.gesture,
      MAIN_ASPECT,
    );
    drawCropPreview(
      this.thumbCanvas,
      this.decoded.source,
      this.decoded.size,
      this.gesture,
      THUMB_ASPECT,
    );
  }

  private onPointerDown(event: PointerEvent): void {
    if (this.busy || !this.decoded) return;
    event.preventDefault();
    this.pointerId = event.pointerId;
    this.lastPointer = { x: event.clientX, y: event.clientY };
    this.mainCanvas.setPointerCapture(event.pointerId);
  }

  private onPointerMove(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId || !this.lastPointer || !this.decoded) return;
    event.preventDefault();
    const dx = event.clientX - this.lastPointer.x;
    const dy = event.clientY - this.lastPointer.y;
    this.lastPointer = { x: event.clientX, y: event.clientY };
    this.gesture = panGesture(this.decoded.size, this.gesture, dx, dy, this.frameSize);
    this.zoomInput.value = String(this.gesture.z);
    this.paint();
  }

  private onPointerUp(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    if (this.mainCanvas.hasPointerCapture(event.pointerId)) {
      this.mainCanvas.releasePointerCapture(event.pointerId);
    }
    this.pointerId = null;
    this.lastPointer = null;
  }

  private releaseDecoded(): void {
    this.decoded?.cleanup();
    this.decoded = null;
  }
}

export function isImageCropError(error: unknown): error is ImageCropError {
  return error instanceof ImageCropError;
}
