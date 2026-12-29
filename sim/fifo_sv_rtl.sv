// ============================================================
// Parameterized Synchronous FIFO — SystemVerilog RTL + Interface
// Simulate (Verilator): verilator --binary --trace fifo_sv_rtl.sv fifo_sv_tb.sv && ./obj_dir/Vfifo_sv_rtl
// ============================================================
typedef struct packed {
    logic [7:0] data;
    logic       valid;
} fifo_pkt_t;

interface fifo_if #(parameter int DEPTH = 8) (input logic clk, input logic rst_n);
    fifo_pkt_t wdata, rdata;
    logic      push, pop, full, empty;

    modport dut (input push, pop, wdata, output full, empty, rdata);
    modport tb  (output push, pop, wdata, input full, empty, rdata);
endinterface

module fifo #(parameter int DEPTH = 8) (fifo_if.dut bus);
    fifo_pkt_t mem [0:DEPTH-1];
    logic [$clog2(DEPTH)-1:0] wr_ptr, rd_ptr;
    logic [$clog2(DEPTH):0]   count;

    always_ff @(posedge bus.clk or negedge bus.rst_n) begin
        if (!bus.rst_n) begin
            wr_ptr <= '0; rd_ptr <= '0; count <= '0; bus.rdata <= '0;
        end else begin
            case ({bus.push && !bus.full, bus.pop && !bus.empty})
                2'b10: begin
                    mem[wr_ptr] <= bus.wdata;
                    wr_ptr <= wr_ptr + 1'b1;
                    count  <= count + 1'b1;
                end
                2'b01: begin
                    bus.rdata <= mem[rd_ptr];
                    rd_ptr <= rd_ptr + 1'b1;
                    count  <= count - 1'b1;
                end
                2'b11: begin
                    mem[wr_ptr] <= bus.wdata;
                    bus.rdata   <= mem[rd_ptr];
                    wr_ptr <= wr_ptr + 1'b1;
                    rd_ptr <= rd_ptr + 1'b1;
                end
                default: ;
            endcase
        end
    end

    assign bus.full  = (count == DEPTH);
    assign bus.empty = (count == 0);
endmodule
