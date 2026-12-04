import React from "react";

const ChunkSourceList = ({ sources = [] }) => (
	<ul>
		{sources.map((source) => (
			<li key={`${source.documentId}-${source.page}`}>
				<strong>[{source.id}]</strong> {source.documentName}, Page {source.page}
			</li>
		))}
	</ul>
);

export default ChunkSourceList;
