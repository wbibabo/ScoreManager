import { defineStore } from "pinia"
const { ipcRenderer } = (window as any).require('electron')
var record=defineStore('records',()=>{
    const getRecordAll=()=>{
        return ipcRenderer.invoke('getAllRecords')
    }
    const getRecords=(page:number,onePageSize:number)=>{
        return ipcRenderer.invoke('getRecords',(page-1)*onePageSize,onePageSize)
    }
    const record=(text:string|{id:number;changes:number;'before-change':number},studentId:number=0)=>{
        ipcRenderer.send('addNewRecords',text,studentId)
    }
    const getRecordsById=(id:number,page?:number,onePageSize?:number)=>{
        if (typeof page === 'number' && typeof onePageSize === 'number') {
            return ipcRenderer.invoke('getRecordsById',id,(page-1)*onePageSize,onePageSize)
        }
        return ipcRenderer.invoke('getRecordsById',id)
    }
    const clearRecords=()=>{
        ipcRenderer.send('clearRecords')
    }
    return {
        getRecordAll,getRecords,record,getRecordsById,clearRecords
    }
})
export default record