export default async function App(root: HTMLElement) {
  const entry = new URL('./arcade/app.js', document.baseURI).href;
  const { mountArcade } = await import(/* @vite-ignore */ entry);
  mountArcade(root);
}
