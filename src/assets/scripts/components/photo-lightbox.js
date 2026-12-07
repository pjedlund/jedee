// <photo-lightbox> — wires PhotoSwipe to the single <a> inside it. esbuild (src/_config/events/build-js.js) bundles PhotoSwipe into this file; the dynamic import keeps the core inlined in the same minified bundle.
import PhotoSwipeLightbox from 'photoswipe/lightbox';

// A 1×1 AVIF; if it decodes, the slides use the link's data-avif-srcset instead of the JPEG srcset. One check per page, shared by every lightbox on it.
const AVIF_PROBE = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=';
let avifSupported = false;
const avifCheck = new Image();
avifCheck.onload = () => { avifSupported = avifCheck.width > 0; };
avifCheck.src = AVIF_PROBE;

class PhotoLightbox extends HTMLElement {
  connectedCallback() {
    // A thumbnail that shows only a detail (activity maps) can't grow into the whole image, so those fade in instead.
    const cropped = this.querySelector('a[data-thumb-cropped]') !== null;
    this.lightbox = new PhotoSwipeLightbox({
      showHideAnimationType: cropped ? 'fade' : 'zoom',
      gallery: this,
      children: 'a',
      pswpModule: () => import('photoswipe'),
      // Two-step zoom: open fit-to-screen, then click/tap to 1:1 native detail (ideal for a 9437px-wide 6x17 negative). Explicit levels because PhotoSwipe's defaults cap the second step below native on wide panoramas.
      initialZoomLevel: 'fit',
      secondaryZoomLevel: 1,
      maxZoomLevel: 1,
      // Zoom with the scroll wheel alone (no Ctrl/Cmd), between fit and 1:1.
      wheelToZoom: true,
      // Almost black, so the page doesn't show through behind the photo (PhotoSwipe's default is 0.8).
      bgOpacity: 0.95,
      // ⚠ A copy of misc/x.svg (Phosphor x-bold), in PhotoSwipe's own icon shape: the wider viewBox draws the X 14px across, the size of the zoom magnifier; the <use> paints its outline shadow, 2px at 32px = 24 units at 384.
      closeSVG: '<svg aria-hidden="true" class="pswp__icn" viewBox="-64 -64 384 384" width="32" height="32"><use class="pswp__icn-shadow" href="#pswp__icn-close" style="stroke-width:24"/><path id="pswp__icn-close" d="M208.49 191.51a12 12 0 0 1-17 17L128 145l-63.51 63.49a12 12 0 0 1-17-17L111 128L47.51 64.49a12 12 0 0 1 17-17L128 111l63.51-63.52a12 12 0 0 1 17 17L145 128Z"/></svg>'
    });
    // ⚠ Until the check above has finished, slides fall back to the JPEG srcset; it is done long before anyone can click, since this script loads on idle.
    this.lightbox.addFilter('itemData', itemData => {
      // ⚠ Without this the detail thumbnail is stretched over the whole map as the loading placeholder.
      if (cropped) delete itemData.msrc;
      // A center-cut thumbnail (square jam covers, data-pswp-cropped) opens through an uncut copy; its own square file would be stretched to the full shape.
      if (itemData.element?.dataset.placeholder) itemData.msrc = itemData.element.dataset.placeholder;
      const avif = itemData.element?.dataset.avifSrcset;
      if (avifSupported && avif) {
        itemData.srcset = avif;
        itemData.src = avif.split(',').at(-1).trim().split(' ')[0];
      }
      return itemData;
    });
    this.lightbox.init();
  }

  disconnectedCallback() {
    this.lightbox?.destroy();
    this.lightbox = null;
  }
}

customElements.define('photo-lightbox', PhotoLightbox);
