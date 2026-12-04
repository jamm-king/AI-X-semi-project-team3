import { useEffect, useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/layout/Layout'
import './App.css';
import Login from './components/Login'
import InboundManage from './components/manage/InboundManage'
import OutboundManage from './components/manage/OutboundManage'
import OrderManage from './components/manage/OrderManage'
import Dashboard from './components/Dashboard'
import QtySimulation from './components/QtySimulation'
import Main from './components/Main'
import ProductManage from './components/manage/ProductManage'
import Signup from './components/Signup'
import SellerManage from './components/manage/SellerManage'
import BuyerManage from './components/manage/BuyerManage'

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
          <Route path="/products" element={<ProductManage />} />
          <Route path="/inbounds" element={<InboundManage />} />
          <Route path="/outbounds" element={<OutboundManage />} />
          <Route path="/orders" element={<OrderManage />} />
          <Route path="/sellers" element={<SellerManage />} />
          <Route path="/buyers" element={<BuyerManage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
