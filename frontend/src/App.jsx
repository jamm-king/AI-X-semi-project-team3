import { BrowserRouter, Route, Routes, useSearchParams } from 'react-router-dom'
import Layout from './layout/Layout'
import './App.css';
import Login from './features/auth/Login'
import InboundManage from './features/manage/pages/InboundManage'
import OutboundManage from './features/manage/pages/OutboundManage'
import OrderManage from './features/manage/pages/OrderManage'
import Dashboard from './features/dashboard/Dashboard'
import QtySimulation from './pages/QtySimulation'
import Main from './pages/Main'
import ProductManage from './features/manage/pages/ProductManage'
import Signup from './features/auth/Signup'
import SellerManage from './features/manage/pages/SellerManage'
import BuyerManage from './features/manage/pages/BuyerManage'

function ManageRoute({ component: Component }) {
  const [searchParams] = useSearchParams()
  const selectedId = searchParams.get('id')

  return <Component key={selectedId ?? ''} selectedId={selectedId} />
}

function App() {
  

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Main />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/simulation" element={<QtySimulation />} />
          <Route path="/products" element={<ManageRoute component={ProductManage} />} />
          <Route path="/inbounds" element={<ManageRoute component={InboundManage} />} />
          <Route path="/outbounds" element={<ManageRoute component={OutboundManage} />} />
          <Route path="/orders" element={<OrderManage />} />
          <Route path="/sellers" element={<ManageRoute component={SellerManage} />} />
          <Route path="/buyers" element={<ManageRoute component={BuyerManage} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
