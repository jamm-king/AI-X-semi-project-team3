import { useState } from 'react'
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
    if (imageFile) data.append("imageFile", imageFile);
    if (dataFile) data.append("dataFile", dataFile);

    try {
      const response = await api.post("/upload", data);
      const { dataResult, imageResult } = response.data.data;
      const errors = [...(dataResult?.errors ?? []), ...(imageResult?.errors ?? [])];
      if (errors.length) {
        alert(`업로드 중 오류 ${errors.length}건이 발생했습니다.\n${errors[0].rowNo}행: ${errors[0].message}`);
      } else if ((dataFile && !dataResult) || (imageFile && !imageResult)) {
        alert("빈 파일이 포함되어 있습니다.");
      } else {
        alert("데이터 업로드에 성공했습니다.");
      }
    } catch (error) {
      const detail = error.response?.data?.detail;
      alert(typeof detail === "string" ? detail : "데이터 업로드에 실패했습니다.");
    }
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
