import React, { useRef } from "react";

const PdfUploader = ({ onUpload }) => {
	const fileInput = useRef();

	const handleChange = (e) => {
		if (e.target.files?.length) onUpload(Array.from(e.target.files));
	};

	return (
		<div>
			<input
				multiple
				type="file"
				accept="application/pdf"
				ref={fileInput}
				onChange={handleChange}
			/>
		</div>
	);
};

export default PdfUploader;
