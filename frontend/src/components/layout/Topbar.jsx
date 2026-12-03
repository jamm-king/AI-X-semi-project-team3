import React from 'react';
import Searchbar from './Searchbar';
import Upload from './Upload';

const Topbar = () => {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <Searchbar />
      </div>
      <div className="topbar-right">
        <Upload />
      </div>
    </header>
  );
};

export default Topbar;