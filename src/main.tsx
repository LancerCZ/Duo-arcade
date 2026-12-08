import App from './App';

const root = document.getElementById('root')!;
App(root).catch((error) => {
  console.error(error);
  root.textContent = 'Duo Arcade 2 could not load. Refresh the page to try again.';
});
