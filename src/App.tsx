import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Create from './pages/Create'
import DeckView from './pages/DeckView'
import Study from './pages/Study'
import StudyPicker from './pages/StudyPicker'
import Live from './pages/Live'
import PublicDecks from './pages/PublicDecks'
import MyDecks from './pages/MyDecks'
import Social from './pages/Social'
import Groups, { GroupView } from './pages/Groups'
import ImportShared from './pages/ImportShared'
import Profile from './pages/Profile'
import Auth from './pages/Auth'
import Settings from './pages/Settings'
import RequireAuth from './components/RequireAuth'

export default function App() {
  return (
    <Routes>
      <Route path="auth" element={<Auth />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="social" element={<Social />} />
        <Route path="decks" element={<MyDecks />} />
        <Route path="public" element={<PublicDecks />} />
        <Route path="explore" element={<PublicDecks />} />
        <Route path="groups" element={<Groups />} />
        <Route path="groups/:id" element={<GroupView />} />
        <Route path="profile" element={<Profile />} />
        <Route path="u/:username" element={<Profile />} />
        <Route path="settings" element={<Settings />} />
        <Route path="create" element={<Create />} />
        <Route path="deck/:id" element={<DeckView />} />
        <Route path="deck/:id/edit" element={<Create />} />
        <Route path="study" element={<StudyPicker />} />
        <Route path="study/:id/:mode" element={<Study />} />
        <Route path="live" element={<Live />} />
        <Route path="import" element={<ImportShared />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  )
}
