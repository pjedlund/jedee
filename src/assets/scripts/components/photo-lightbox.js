// <photo-lightbox>: wires PhotoSwipe to the single <a> inside it; esbuild bundles PhotoSwipe into this file.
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
      // Opens fit to screen, a click zooms to 1:1; set here because PhotoSwipe's default stops short of 1:1 on wide panoramas.
      initialZoomLevel: 'fit',
      secondaryZoomLevel: 1,
      maxZoomLevel: 1,
      // Zoom with the scroll wheel alone (no Ctrl/Cmd), between fit and 1:1.
      wheelToZoom: true,
      // Almost black, so the page doesn't show through behind the photo (PhotoSwipe's default is 0.8).
      bgOpacity: 0.95,
      // A copy of misc/x-circle.svg (Phosphor x-circle-fill) in PhotoSwipe's icon shape: the wider viewBox draws the circle 20px across.
      closeSVG: '<svg aria-hidden="true" class="pswp__icn" viewBox="-32 -32 320 320" width="32" height="32"><use class="pswp__icn-shadow" href="#pswp__icn-close" style="stroke-width:24"/><path id="pswp__icn-close" d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m37.66 130.34a8 8 0 0 1-11.32 11.32L128 139.31l-26.34 26.35a8 8 0 0 1-11.32-11.32L116.69 128l-26.35-26.34a8 8 0 0 1 11.32-11.32L128 116.69l26.34-26.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg>'
    });
    // Until the AVIF check has finished, slides use the JPEG srcset.
    this.lightbox.addFilter('itemData', itemData => {
      // Without this the detail thumbnail is stretched over the whole map as the loading placeholder.
      if (cropped) delete itemData.msrc;
      // A center-cut thumbnail (square jam covers, data-pswp-cropped) opens through an uncut copy; its square file would be stretched to the full shape.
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
