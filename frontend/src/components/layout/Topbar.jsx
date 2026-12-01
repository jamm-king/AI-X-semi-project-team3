import React from 'react'
import Searchbar from './Searchbar'
import Upload from './Upload'

const Topbar = () => {
  return (
    <div style={{
      width: "100%",
      flex: 1,
      display: "flex",
      flexDirection: "row",
      justifyContent: "space-between"
    }}>
      <Searchbar />
      <Upload />
    </div>
  )
}

export default Topbar