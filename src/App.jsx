import React from 'react';
import { ThemeProvider } from './theme/ThemeContext.jsx';
import { DatasetProvider, useDataset } from './state/DatasetContext.jsx';
import { FilterProvider } from './state/FilterContext.jsx';
import { setRoute, useRoute } from './lib/route.js';
import AppShell from './components/layout/AppShell.jsx';
import FilterBar from './components/layout/FilterBar.jsx';
import Button from './components/ui/Button.jsx';
import { PageState } from './components/ui/StateView.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import ChartsPage from './pages/ChartsPage.jsx';
import MapPage from './pages/MapPage.jsx';
import TablePage from './pages/TablePage.jsx';
import UploadPage from './pages/UploadPage.jsx';
import GlossaryPage from './pages/GlossaryPage.jsx';

const PAGES = {
  overview: OverviewPage,
  analytics: AnalyticsPage,
  charts: ChartsPage,
  map: MapPage,
  table: TablePage,
  upload: UploadPage,
  glossary: GlossaryPage,
};

function Routes() {
  const { tab } = useRoute();
  const { status, error, refresh } = useDataset();
  const Page = PAGES[tab] || OverviewPage;

  // Upload and the Glossary must stay reachable when the database is empty or the API is down.
  if (tab === 'upload' || tab === 'glossary') return <Page />;
  if (status === 'loading') return <PageState kind="loading" />;
  if (status === 'error') return <PageState kind="error" message={error?.message} action={refresh} />;
  if (status === 'empty') {
    return (
      <PageState
        kind="empty"
        title="The database is empty"
        message="Upload a CSV file to store it and generate the dashboard."
        action={
          <Button variant="primary" onClick={() => setRoute({ tab: 'upload', query: '' })}>
            Upload a CSV
          </Button>
        }
      />
    );
  }
  return (
    <>
      <FilterBar />
      <div role="region" aria-label={`${tab} content`}>
        <Page />
      </div>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <DatasetProvider>
        <FilterProvider>
          <AppShell>
            <Routes />
          </AppShell>
        </FilterProvider>
      </DatasetProvider>
    </ThemeProvider>
  );
}
