import React from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import Main from '../Main'

const Layout = ({ children }) => {
  return (
    <div style={{
      display: "flex",
      flexDirection: "row",
      width: "100vw",
      height: "100vh",
    }}>
      <Sidebar />
      <div style={{
        flex:5,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center"
      }}>
        <Topbar />
        <main style={{
          backgroundColor: "#F5F5F2",
          width: "100%",
          flex: 12,
          boxSizing: "border-box"
        }}>
          { children }
        </main>
      </div>
    </div>
  )
}

export default Layout