import React, { useState } from 'react'
import { createPortal } from 'react-dom';
import { api } from '../../api/axios';
import './Upload.css';

const Upload = ({ onClose }) => {
  const [dataFile, setDataFile] = useState(null);
  const [imageFile, setImageFile] = useState(null);

  const uploadFile = async () => {
    if(!dataFile && !imageFile) {
      return;
    }

    const data = new FormData();
    data.append("imageFile", imageFile);
    data.append("dataFile", dataFile);

    const response = await api.post(
      path="/upload",
      data=data
    )
    
    if(response.status !== "200") {
      alert("데이터 업로드에 실패했습니다.")
      return;
    }

    alert("데이터 업로드에 성공했습니다.");
  };

  const handleImageFileDrop = (e) => {
    e.preventDefault();

    const file = e.dataTransfer.files[0];
    if(file) {
      setImageFile(file);
    }
  };

  const handleDataFileDrop = (e) => {
    e.preventDefault();

    const file = e.dataTransfer.files[0];
    if(file) {
      setDataFile(file);
    }
  };

  const getExtension = (file) => {
    return file.name.split(".")[1].toUpperCase();
  };

  return createPortal(
    <div className="upload-overlay" onClick={onClose}>
      <section className="upload-desc" onClick={(e)=>{e.stopPropagation()}}>
        <h2>데이터 업로드</h2>
        <p>시스템 규격의 엑셀, csv 파일을 올립니다</p>
        <div className="upload-content" onDragOver={(e)=>{e.preventDefault()}} onDrop={handleImageFileDrop}>
          <label htmlFor="imageFile" className="file-upload">
            <h2>이미지 파일을 끌어다 놓거나 눌러서 고르세요</h2>
            <p>엑셀, CSV 시스템규격 양식</p>
            <input id="imageFile" type="file" accept=".csv, .xlsx" onChange={(e)=>setImageFile(e.target.files[0])} hidden />
          </label>
        </div>
        <div className="upload-content">
          <label htmlFor="dataFile" className="file-upload" onDragOver={(e)=>{e.preventDefault()}} onDrop={handleDataFileDrop}>
            <h2>데이터 파일을 끌어다 놓거나 눌러서 고르세요</h2>
            <p>엑셀, CSV 시스템규격 양식</p>
            <input id="dataFile" type="file" accept=".csv, .xlsx" onChange={(e)=>setDataFile(e.target.files[0])} hidden />
          </label>
        </div>
        { imageFile && (
          <div className="selected-file">
            <p className="file-type">{getExtension(imageFile)}</p>
            <p className="file-name">{imageFile.name}</p>
            <p>이미지 파일</p>
          </div>
        )}
        { dataFile && (
          <div className="selected-file">
            <p className="file-type">{getExtension(dataFile)}</p>
            <p className="file-name">{dataFile.name}</p>
            <p>데이터 파일</p>
          </div>
        )}
        <div className="upload-actions">
          <button id="cancel" onClick={onClose}>취소</button>
          <button id="upload" onClick={uploadFile} disabled={!imageFile && !dataFile}>업로드</button>
        </div>
      </section>
    </div>,
    document.body
  );
}

export default Upload;