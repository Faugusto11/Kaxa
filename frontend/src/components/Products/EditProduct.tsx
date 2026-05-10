import React from 'react'
import { useProductContext } from '../../Context/ProductContext'

const EditProduct = () => {

    const { actualProduct } = useProductContext()

    return (
        <div className='border z-50 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1/3 w-1/3 bg-[#ffffff] text-[#1e1e1e] rounded-xl'>
            <div className='absolute right-2 top-2'>
            </div>
            <h1>{actualProduct?.nome_produto}</h1>
        </div>
    )
}

export default EditProduct