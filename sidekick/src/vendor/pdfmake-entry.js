// Build entry for a narrow browser-only PDF renderer. Mirrors pdfmake's
// browser wrapper for the app's only consumption path (getBuffer).
// No browser download/open/file-saver or Node file-system feature is exposed.
import base from 'pdfmake/js/base.js';
import output from 'pdfmake/js/OutputDocument.js';
const PdfMakeBase=base.default, OutputDocument=output.default;
class BrowserPdfMake extends PdfMakeBase {
  constructor(){
    super();
    this.localAccessPolicy=()=>false;
    this.fonts={Roboto:{normal:'Roboto-Regular.ttf',bold:'Roboto-Medium.ttf',
      italics:'Roboto-Italic.ttf',bolditalics:'Roboto-MediumItalic.ttf'}};
  }
  addVirtualFileSystem(vfs){
    for(const [key,value] of Object.entries(vfs)){
      const data=typeof value==='object'?value.data:value;
      const encoding=typeof value==='object'?value.encoding||'base64':'base64';
      this.sharedVirtualfs.writeFileSync(key,data,encoding);
    }
  }
  _transformToDocument(doc){return new OutputDocument(doc);}
}
export default new BrowserPdfMake();
